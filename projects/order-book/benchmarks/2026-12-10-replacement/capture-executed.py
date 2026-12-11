from pathlib import Path
import subprocess,json,hashlib,datetime,time
root=Path('/tmp/order-book-comparison-2026-12-10')
assert (root/'manifest.json').exists(), 'Build and correctness gates must pass first'
out=Path('/Users/Palmer/Documents/Projects/Portfolio/projects/order-book/benchmarks/2026-12-10-replacement');out.mkdir(parents=True,exist_ok=True)
assert not list(out.glob("pair-*.txt")), "Existing timing captures must not be overwritten"
def now():return datetime.datetime.now(datetime.timezone.utc).isoformat()
def capture(args):
 r=subprocess.run(args,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT);return {'command':args,'exit_code':r.returncode,'output':r.stdout}
def host():return {name:capture(cmd) for name,cmd in [('os',['sw_vers']),('hardware',['sysctl','hw.model','hw.memsize','hw.ncpu','machdep.cpu.brand_string']),('power',['pmset','-g','batt']),('power_settings',['pmset','-g','custom']),('thermal',['pmset','-g','therm']),('load',['uptime']),('activity',['top','-l','1','-n','0'])]}
meta=json.loads((root/'manifest.json').read_text());meta.update({'start_utc':now(),'protocol':{'pairs':6,'repetitions_per_mode':10,'warmups_per_mode':1,'seed':42,'initial_orders':[1000,10000],'primary':'replace, 10000 initial orders: median throughput','aggregation':'median of all 60 per-run throughput values per revision and workload/size; median and range of six paired capture-median ratios; latency summaries are medians of six per-capture pooled quantiles, not globally pooled quantiles','order':'Odd pairs baseline then candidate; even pairs candidate then baseline. Odd pairs 1000 then 10000; even pairs 10000 then 1000.'},'host_before':host(),'power_samples':[],'invocations':[]})
repo=Path('/Users/Palmer/Documents/Projects/Order_Book')
meta['compiler']=capture([str(repo/'.tools/llvm/bin/clang++'),'--version'])
meta['cmake']=capture([str(repo/'.tools/cmake-venv/bin/cmake'),'--version'])
for relative in ['benchmarks/benchmark.cpp','benchmarks/harness.cpp','benchmarks/workloads.cpp','benchmarks/allocation_profile.cpp','CMakeLists.txt']:
 assert (root/'baseline'/relative).read_bytes()==(root/'candidate'/relative).read_bytes(),relative+' differs'
for label in ['baseline','candidate']:
 for mode in ['release','sanitize']:
  for kind in ['configure','build','tests']:
   path=root/f'{label}-{mode}-{kind}.txt';(out/path.name).write_bytes(path.read_bytes())
  flags=root/f'{label}-{mode}'/'CMakeFiles/order_book.dir/flags.make';(out/f'{label}-{mode}-flags.txt').write_bytes(flags.read_bytes())
 for repeat in [1,2]:
  result=subprocess.check_output([str(root/f'{label}-release/order_book_allocation_profile')]);(out/f'{label}-allocations-{repeat}.txt').write_bytes(result)
 assert (out/f'{label}-allocations-1.txt').read_bytes()==(out/f'{label}-allocations-2.txt').read_bytes()
# Run timings serially, after builds, tests and allocation instrumentation finish.
for pair in range(1,7):
 meta['power_samples'].append({'pair':pair,'at_utc':now(),'power':capture(['pmset','-g','batt'])})
 for size in ([1000,10000] if pair%2 else [10000,1000]):
  for label in (['baseline','candidate'] if pair%2 else ['candidate','baseline']):
   filename=f'pair-{pair}-{label}-{size}.txt';args=[str(root/f'{label}-release/order_book_benchmark'),str(size),'42','10'];start=now()
   with (out/filename).open('w') as stream:subprocess.run(args,stdout=stream,stderr=subprocess.STDOUT,check=True)
   meta['invocations'].append({'file':filename,'command':args,'start_utc':start,'end_utc':now(),'sha256':hashlib.sha256((out/filename).read_bytes()).hexdigest()})
 print(f'Completed pair {pair}/6 at both sizes',flush=True)
meta['end_utc']=now();meta['host_after']=host()
(out/'manifest.json').write_text(json.dumps(meta,indent=2)+'\n')
print('Captured '+str(out),flush=True)
