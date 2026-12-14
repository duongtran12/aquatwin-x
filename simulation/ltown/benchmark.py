"""Independent stress tests of the frozen detector. Run on Linux in the backend image."""
import resource
from concurrent.futures import ProcessPoolExecutor
from time import perf_counter

import numpy as np
import pandas as pd

from .config import DATA, OUTPUT, STEP, SENSORS, sha, write
from .dataset import cases, generate
from .detector import features, load_model, score, alert_starts, WINDOW
from .train import samples


def tree(x, y, depth=4):
    """Binary CART, Gini impurity, maximum depth 4 and minimum leaf size 8."""
    best = None
    if depth and len(y) >= 16 and np.unique(y).size > 1:
        for col in range(x.shape[1]):
            order = np.argsort(x[:, col])
            a, b = x[order, col], y[order]
            for n in np.flatnonzero(a[:-1] < a[1:])+1:
                if min(n, len(y)-n) < 8:
                    continue
                loss = n*np.var(b[:n]) + (len(y)-n)*np.var(b[n:])
                if best is None or loss < best[0]:
                    best = loss, col, float(a[n-1]+a[n])/2
    if best is None:
        return float(np.mean(y))
    _, col, threshold = best
    left = x[:, col] < threshold
    return int(col), threshold, tree(x[left], y[left], depth-1), tree(x[~left], y[~left], depth-1)


def predict(node, row):
    while isinstance(node, tuple):
        col, limit, left, right = node
        node = left if row[col] < limit else right
    return node


def signals(data, detector, cart):
    windows = [features(data[i-WINDOW+1:i+1]) for i in range(WINDOW-1, len(data))]
    valid = [i for i,x in enumerate(windows) if x is not None]
    values = np.array([windows[i] for i in valid])
    for name, threshold, scores in (
        ("logistic", detector["threshold"], score(detector, values) if valid else []),
        ("tree", .5, [predict(cart,x) for x in values])
    ):
        sequence = [None]*len(data)
        for i,s in zip(valid, scores):
            sequence[i+WINDOW-1] = float(s)
        count = detector["consecutive"] if name=="logistic" else 1
        yield name, list(alert_starts(sequence, threshold, count)), np.array([v is not None for v in sequence])


def annual(detector, cart):
    folder = DATA/"processed/open-data-audit"
    tables, hashes = [], {}
    for kind in ["pressure","flow","leaks"]:
        path = folder/f"ltown_2019_{kind}_simulated.csv"
        hashes[kind] = sha(path.read_bytes())
        tables.append(pd.read_csv(path,sep=";", decimal=",",index_col=0,parse_dates=True))
    pressure, flow, leaks = tables
    assert pressure.index.equals(flow.index) and flow.index.equals(leaks.index)
    assert (np.diff(flow.index.to_numpy()) == np.timedelta64(5,"m")).all()
    # Input flow CSV in m³/h (CMH). The detector consumes m³/s.
    data = pd.concat([pressure,flow/3600],axis=1)[SENSORS].to_numpy()
    active = leaks.to_numpy()>0
    starts = np.flatnonzero((active[1:] & ~active[:-1]).any(axis=1))+1
    truth = np.zeros(len(data),dtype=bool)
    for i in starts:
        truth[i:i+6] = True
    result = dict(samples=len(data),hashes=hashes,events=len(starts),
                  label="any pipe rising from zero, merged at same timestamp, [onset, onset+30 min)")
    for name,alarms,covered in signals(data,detector,cart):
        used = set()
        delays = []
        for i in starts:
            match = next((j for j in alarms if j not in used and i<=j<i+6),None)
            if match is not None:
                used.add(match)
                delays.append(int(match-i)*5)
        false = sum(1 for j in alarms if not truth[j])
        result[name] = dict(detected=len(used),delays_min=delays,alarms=len(alarms),outside_window=false,
                            outside_per_day=false*288/int((covered & ~truth).sum()))
    return result


def benchmark():
    start = perf_counter()
    detector = load_model()
    rows = list(samples("train"))
    cart = tree(np.vstack([x for x,_,_ in rows]),np.concatenate([y for _,y,_ in rows]))
    old = {g["pipe_id"] for g in cases()}
    groups = [dict(split="benchmark",pipe_id=f"p{p}",position_percent=40,start_time=2700,
                   duration=7200,planned_end=7200,planned_start=7200,multiplier=1.03,
                   shift=(i%4)*21600,area=[.00008,.00022,.0005][i%3],surge=False)
              for i,p in enumerate([84,119,570,256,122,101,99,213,409,639,750,630])]
    assert not old.intersection(g["pipe_id"] for g in groups)
    records = []
    rng = np.random.default_rng(104)
    with ProcessPoolExecutor(max_workers=3) as pool:
        for result in pool.map(generate,groups):
            group = result["group"]
            if "error" in result:
                raise ValueError(result["error"])
            print(group["pipe_id"],flush=True)
            for mode in ["clean","noise","missing"]:
                for variant in ["normal","fault"]:
                    data = result[variant][:-1].copy()
                    if mode=="noise":
                        data[:,:33] += rng.normal(0,.05,data[:,:33].shape)
                        data[:,33:] += rng.normal(0,.00005,data[:,33:].shape)
                    if mode=="missing":
                        data[8:11,0] = np.nan
                    onset = group["start_time"]//STEP if variant=="fault" else len(data)
                    for name,alarms,valid in signals(data,detector,cart):
                        first = next((a for a in alarms if a>=onset),None)
                        records.append(dict(pipe=group["pipe_id"],hour=group["shift"]/3600+.75,model=name,
                                            mode=mode,variant=variant,area=group["area"],
                                            delay_min=None if first is None else (first-onset)*5,
                                            false=sum(i<onset for i in alarms),negative=int(valid[:onset].sum()),
                                            valid=int(valid.sum())))
    metrics = {}
    df = pd.DataFrame(records)
    for keys in [["model","mode"],["model","mode","area"],["model","mode","hour"]]:
        for key,group in df.groupby(keys):
            delays = group.delay_min.dropna()
            metrics[str(key)] = dict(events=int((group.variant=="fault").sum()),hits=len(delays),
                median_min=float(delays.median()) if len(delays) else None, false=int(group.false.sum()),
                false_per_day=float(group.false.sum()*288/group.negative.sum()),
                coverage=float(group.valid.sum()/len(group)/18))
    report = dict(model=detector["model_version"], cart=cart, groups=groups,metrics=metrics,rows=records)
    report["annual"] = annual(detector,cart)
    report.update(seconds=perf_counter()-start,peak_rss_kib=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
                  largest_child_kib=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)
    write(OUTPUT/"finish-84f1ec7/benchmark.json",report)
    print(report["annual"])


if __name__=="__main__":
    benchmark()
