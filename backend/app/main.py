from contextlib import asynccontextmanager
from threading import Event, Thread

from fastapi import FastAPI, Request, Depends
from backend.app.access import identify, current
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.app.api.health import router as health_router
from backend.app.services import monitor, normal
from backend.app.api.operations import router as operations_router
from backend.app.api.experiments import router as experiments_router
from backend.app.api.history import router as history_router
from backend.app.api.networks import router as networks_router
from backend.app.api.recovery import router as recovery_router
from backend.app.api.simulations import router as simulations_router
from backend.app.config import get_settings
from simulation.engine.simulator import HydraulicConvergenceError


settings = get_settings()


@asynccontextmanager
async def lifespan(app):
    from backend.app.services import cloud
    from backend.app.dependencies import get_history_store, get_aquatwin_service
    from backend.app.api.operations import operations

    stop = Event()
    worker = None
    issuer = None
    if __import__("os").getenv("AQUATWIN_ACCESS_FILE"):
        from backend.app.services.documents import issue_pending

        issuer = Thread(
            target=issue_pending,
            args=(operations(get_history_store(), get_aquatwin_service()), stop),
            daemon=True,
        )
        issuer.start()
    if __import__("os").getenv("AQUATWIN_ACCESS_FILE"):
        Thread(target=normal.warm, daemon=True).start()
    if cloud.enabled("sns") or cloud.enabled("s3"):
        store = operations(get_history_store(), get_aquatwin_service())
        worker = Thread(target=cloud.worker, args=(store, stop), daemon=True)
        worker.start()
    try:
        yield
    finally:
        stop.set()
        if issuer:
            issuer.join(timeout=5)
        if worker:
            worker.join(timeout=5)


app = FastAPI(
    lifespan=lifespan,
    dependencies=[Depends(identify)],
    title="AquaTwin-X API",
    description="API mô phỏng và hỗ trợ phục hồi mạng lưới cấp nước",
    version=settings.aquatwin_version,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Accept", "Authorization"],
)

app.include_router(health_router, prefix="/api")
app.include_router(monitor.router, prefix="/api")
app.include_router(normal.router, prefix="/api")
app.include_router(operations_router, prefix="/api")
app.include_router(experiments_router, prefix="/api")
app.include_router(history_router, prefix="/api")
app.include_router(networks_router, prefix="/api")
app.include_router(simulations_router, prefix="/api")
app.include_router(recovery_router, prefix="/api")


@app.get("/api/session")
def session():
    return {"role": current.get()}


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.exception_handler(FileNotFoundError)
def file_not_found_handler(request: Request, exc: FileNotFoundError) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": str(exc)})


@app.exception_handler(ValueError)
def invalid_input_handler(request: Request, exc: ValueError) -> JSONResponse:
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.exception_handler(RuntimeError)
def simulation_runtime_handler(request: Request, exc: RuntimeError) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.exception_handler(HydraulicConvergenceError)
def hydraulic_convergence_handler(
    request: Request, exc: HydraulicConvergenceError
) -> JSONResponse:
    return JSONResponse(status_code=422, content={"detail": str(exc)})


@app.get("/")
def root() -> dict[str, str]:
    return {
        "name": "AquaTwin-X API",
        "version": settings.aquatwin_version,
        "build_commit": settings.aquatwin_build_commit,
        "docs": "/docs",
    }
