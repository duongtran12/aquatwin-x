# L-Town exercise

L-TOWN.inp is the unmodified L-Town v1.2 network by Vrachimis and colleagues, KIOS Research and Innovation Center of Excellence, [BattLeDIM 2020](https://doi.org/10.5281/zenodo.4017659), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The sensor IDs are drawn from the 2019 pressure and flow headers. The optional 2019 CSVs serve channel checks and a separate onset evaluation in LT14. Their values are not training inputs. See [the LT15 guide](../../docs/ltown-delivery.md) for the role-based release.

From the repository root run `docker compose run --rm --no-deps backend python -m simulation.ltown.prepare` after building the backend. This changes only the imported duration to 24h, checks both hashes, creates the generated isolation valve layer through the API and verifies all 289 baseline samples. Exercise simulations explicitly set the required pressure to 15 m for PDD. This is a demonstration assumption. Use SI internally. The application converts flow to L/s for display.

The two case JSON files specify seconds since the simulated start of day. Leak area is in square metres, position in percent. The area, start, closure and repair times are exercise assumptions. The detector does not receive these files as features.
