# Same-price replacement benchmark comparison — December 10, 2026

## Result

For same-price replacement at **10,000 initial orders, seed 42**, median throughput
increased from **8.668M to 25.115M commands/sec**:
**2.90× throughput (+189.7%)**.
This exceeds the preselected +10% replacement-throughput hypothesis.
All six paired captures improved: paired capture-median ratios ranged from
2.69× to 2.95× (median 2.89×).

Mixed-workload throughput at the same size increased from 7.148M
to 8.267M commands/sec (+15.7%).
Its six paired gains ranged from +5.6% to +19.8%,
with a median paired gain of +12.3%.
The ratio of aggregate medians and median paired ratio are different statistics;
both are reported rather than treating them as interchangeable.

The standalone allocation diagnostic measured **3 → 1 allocations per replacement**,
**3 → 1 deallocations**, and **128 → 48 requested bytes per command** at both sizes.
Two diagnostic runs per revision returned identical counts. No allocation
instrumentation was present in the timed benchmark executables.

## Revisions and validation

- Baseline: `224203a4100f38b666180ff97ab6c7095d77dc8b`.
- Optimized: `23079eaed9f179cc3eb59433e9d33d5ead583a29`.
- Fresh source snapshots were exported with `git archive` and built separately.
  The original checkout was not modified and existing binaries were not reused.
- Benchmark entry point, timing harness, workload generator, allocation diagnostic
  and CMakeLists were byte-identical between revisions.
- Both revisions passed **12/12 CTest cases** in fresh Release and Debug ASan/UBSan
  builds before timing (48 passing test executions total). No compiler warnings or
  sanitizer findings were reported. Logs and flags are included.
- All 1,440 throughput runs had matching acceptance, event, fill, quantity,
  occupancy and checksum outcomes across repetitions and revisions for each
  workload/size. The harness also checks latency-pass outcomes and invariants.

## Protocol and aggregation

Six paired captures per size; sizes 1,000 and 10,000. Each invocation runs all six
workloads, seed 42, one warmup per mode and ten measured fresh-book repetitions
per mode. Thus each workload/size/revision has **60 throughput observations**.
Odd pairs run baseline then candidate; even pairs reverse the order. Size order
also alternates. All invocations ran serially, after builds and tests finished.

Primary metric: replacement throughput at 10,000 initial orders, as specified in
the repository's existing allocation-profile experiment. Headline throughput is
the conventional median of all 60 per-run command rates for each revision;
percentage change is the ratio of those medians minus one. Pair ranges use each
invocation's harness-reported nearest-rank median of ten observations. No samples
were trimmed. These ranges are descriptive, not confidence intervals.

Latency is measured in separate passes. The table reports the **median of six
per-capture pooled p50/p99 values**, not a global pooled percentile. With six values,
the median can be fractional even though individual samples are integer ns.
Full per-capture/per-operation quantiles, maxima and clock overhead remain in raw
files. The summary CSV includes quantile ranges and observed maxima.

Throughput includes engine processing and synchronous event consumption/destruction.
Latency times `process()`, including event allocation/emission, but consumes and
destroys events after the timer. Setup, generation, parsing, I/O and invariant scans
are excluded. Matching workloads include replenishment commands. See the pinned
[workload definitions](https://github.com/remlap4/Order_Book/blob/23079eaed9f179cc3eb59433e9d33d5ead583a29/docs/benchmark-workloads.md).

## Environment and limitations

Apple M2 Pro (Mac14,9), arm64, 10 CPU cores, 16 GiB RAM; macOS 15.7.9 (24G830).
Clang 23.1.5, CMake 4.4.5, Apple SDK headers and system C++ runtime.
Release `-O3 -DNDEBUG -std=c++20`, sanitizers off; no LTO/native CPU flags.
Compiler version, exact flags, executable SHA-256 digests, timestamps and host
snapshots are preserved in `manifest.json` and the build logs.

Main capture: 2026-12-10T23:34:23.473291+00:00 through 2026-12-10T23:34:33.796780+00:00.
Battery power at 100%; low-power mode off. Power source was checked before/after
and before every pair: all eight checks reported battery power. No thermal or
performance warning was recorded. Background desktop applications remained active;
CPU idle snapshots were 73.50% before and 48.99% after. No CPU affinity, frequency
lock or process isolation was used. Host snapshots do not continuously monitor
conditions within individual measurements.

These are short synthetic desktop tests, not realistic exchange traffic or
production latency guarantees. Timing granularity is roughly 41–42 ns, with zero
clock-pair observations; clock overhead is retained, not subtracted. Small latency
changes should not be overinterpreted. Replacement p99 summaries improved, but
per-capture ranges overlap (baseline 167–291 ns, candidate 42–209 ns), and large
outliers remain. Mixed maximum observed latency increased from 139,917 ns to
199,875 ns; this capture does not establish a universal tail-latency improvement.

An initial capture crossed from AC to battery power. It is preserved in
`initial-power-transition/` and **excluded from the headline and tables below**
because the power condition changed. That capture also showed a large replacement
gain; it is retained for transparency, not combined with the consistent-power run.

## Full throughput comparison

M/s is million commands/sec. Ranges retain all 60 measured command rates.

| Initial orders | Workload | Baseline M/s (range) | Optimized M/s (range) | Change | Paired change range |
| --- | --- | ---: | ---: | ---: | ---: |
| 1,000 | passive | 12.448 (7.417–12.632) | 12.390 (10.059–12.507) | -0.5% | -1.2% to +1.8% |
| 1,000 | cancel | 10.533 (4.889–10.738) | 10.652 (7.132–10.772) | +1.1% | -0.1% to +5.1% |
| 1,000 | replace | 8.949 (4.084–9.033) | 27.273 (16.517–27.778) | +204.8% | +204.0% to +206.4% |
| 1,000 | aggressive | 7.651 (6.848–7.768) | 7.564 (6.596–7.752) | -1.1% | -3.2% to +2.2% |
| 1,000 | sweep | 5.542 (4.845–5.825) | 5.755 (4.805–5.859) | +3.8% | +0.2% to +7.2% |
| 1,000 | mixed | 7.562 (6.237–7.830) | 8.410 (6.719–8.707) | +11.2% | +9.1% to +14.0% |
| 10,000 | passive | 12.064 (10.472–12.593) | 11.983 (10.701–12.405) | -0.7% | -4.5% to +3.3% |
| 10,000 | cancel | 10.403 (7.532–10.526) | 10.369 (8.034–10.501) | -0.3% | -3.3% to +2.7% |
| 10,000 | replace | 8.668 (4.570–8.778) | 25.115 (15.341–25.467) | +189.7% | +169.5% to +195.1% |
| 10,000 | aggressive | 7.556 (4.886–7.763) | 7.475 (4.977–7.748) | -1.1% | -6.6% to +12.5% |
| 10,000 | sweep | 5.674 (5.469–5.819) | 5.740 (4.677–5.871) | +1.2% | +0.7% to +1.8% |
| 10,000 | mixed | 7.148 (5.013–7.655) | 8.267 (5.919–8.577) | +15.7% | +5.6% to +19.8% |

Small aggregate throughput regressions remain visible: passive at both sizes,
aggressive at both sizes, and cancellation at 10,000. Their paired ranges span
both gains and losses; this experiment does not resolve those small differences
as systematic regressions. It also does not justify claiming zero regressions.
Mixed gains were positive in every pair at both sizes.

## Latency comparison

Median of six per-capture pooled quantiles; ns. See aggregation above.

| Initial orders | Workload | Baseline p50 | Optimized p50 | Baseline p99 | Optimized p99 |
| --- | --- | ---: | ---: | ---: | ---: |
| 1,000 | passive | 83 | 83 | 84 | 84 |
| 1,000 | cancel | 83 | 83 | 125 | 125 |
| 1,000 | replace | 84 | 41 | 125 | 42 |
| 1,000 | aggressive | 125 | 125 | 167 | 187.5 |
| 1,000 | sweep | 84 | 84 | 417 | 417 |
| 1,000 | mixed | 84 | 83 | 375 | 375 |
| 10,000 | passive | 83 | 83 | 84 | 125 |
| 10,000 | cancel | 83 | 83 | 146 | 166.5 |
| 10,000 | replace | 125 | 41 | 208.5 | 62.5 |
| 10,000 | aggressive | 125 | 125 | 167 | 167 |
| 10,000 | sweep | 84 | 84 | 416 | 417 |
| 10,000 | mixed | 84 | 83 | 417 | 396 |

## Reproduce

Use the two exact revisions above and the compiler/toolchain described in the
repository's build instructions. Export each revision into a separate source
directory with `git archive`; make the local LLVM toolchain available at each
snapshot's `.tools/llvm`. For each snapshot:

```sh
cmake -S <source> -B <release-build> -DCMAKE_BUILD_TYPE=Release -DORDER_BOOK_SANITIZERS=OFF -DCMAKE_TOOLCHAIN_FILE=<source>/cmake/macos-local-llvm.cmake
cmake --build <release-build> --parallel 4
ctest --test-dir <release-build> --output-on-failure
cmake -S <source> -B <sanitize-build> -DCMAKE_BUILD_TYPE=Debug -DORDER_BOOK_SANITIZERS=ON -DCMAKE_TOOLCHAIN_FILE=<source>/cmake/macos-local-llvm.cmake
cmake --build <sanitize-build> --parallel 4
ctest --test-dir <sanitize-build> --output-on-failure
<release-build>/order_book_allocation_profile
<release-build>/order_book_allocation_profile
```

After all correctness gates pass, run six pairs serially, alternating revision
order and size order as described above. Each invocation uses:

```sh
<release-build>/order_book_benchmark 1000 42 10
<release-build>/order_book_benchmark 10000 42 10
```

Capture power/thermal state and background load, keep every raw result, and compare
outcomes/checksums before summarizing. Do not benchmark concurrently with builds,
tests, other benchmarks or allocation instrumentation.

The executed build, capture and analysis scripts are included as
`build-executed.py`, `capture-executed.py`, and `analyze-executed.py`. They retain
this machine's paths and overwrite guards; adapt the paths to fresh directories
before reproducing elsewhere. `summary.csv` and `summary.json` contain all computed
values. `manifest.json` identifies every timed invocation and its output hash.

The historical December 6 portfolio figures (7.75M/s mixed, 84 ns median, 375 ns
p99) remain a separate baseline capture. This comparison does not replace them
with a cross-session speedup calculation; it uses a freshly measured baseline.
