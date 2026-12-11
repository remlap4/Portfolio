from pathlib import Path
import re,json,statistics as st,csv,hashlib
out=Path('/Users/Palmer/Documents/Projects/Portfolio/projects/order-book/benchmarks/2026-12-10-replacement')
meta=json.loads((out/'manifest.json').read_text());rows=[];groups={};checks={}
def fields(line):return dict(re.findall(r'(\w+)=([^\s]+)',line))
for invocation in meta['invocations']:
 path=out/invocation['file'];assert hashlib.sha256(path.read_bytes()).hexdigest()==invocation['sha256']
 m=re.match(r'pair-(\d+)-(baseline|candidate)-(\d+)\.txt',path.name);pair,label,size=int(m[1]),m[2],int(m[3]);work=None
 for line in path.read_text().splitlines():
  f=fields(line)
  if line.startswith('workload='):
   work=f['workload'];assert int(f['initial_live'])==size and f['repetitions_per_mode']=='10'
   group=groups.setdefault((size,work,label),{'runs':[],'capture_medians':{},'p50':[],'p99':[],'max':[]})
  elif line.startswith('run=') and 'commands_per_second' in f:
   group['runs'].append(float(f['commands_per_second']))
   key=(size,work); signature=tuple(f[x] for x in ['accepted','rejected','events','fills','traded_quantity','min_live','max_live','final_live','checksum']);checks.setdefault(key,signature);assert checks[key]==signature,(key,'outcomes or checksum differ')
  elif f.get('metric')=='commands_per_second':
   group['capture_medians'][pair]=float(f['p50'])
  elif line.startswith('pooled operation=all'):
   for k in ['p50','p99','max']:group[k].append(int(f[k]))
for size in [1000,10000]:
 for work in ['passive','cancel','replace','aggressive','sweep','mixed']:
  b=groups[size,work,'baseline'];c=groups[size,work,'candidate'];assert len(b['runs'])==len(c['runs'])==60
  assert len(b['p99'])==len(c['p99'])==6
  ratios=[c['capture_medians'][i]/b['capture_medians'][i] for i in range(1,7)]
  row={'initial_orders':size,'workload':work,'baseline_mcmd_s':st.median(b['runs'])/1e6,'candidate_mcmd_s':st.median(c['runs'])/1e6,'throughput_change_pct':(st.median(c['runs'])/st.median(b['runs'])-1)*100,'paired_change_min_pct':(min(ratios)-1)*100,'paired_change_median_pct':(st.median(ratios)-1)*100,'paired_change_max_pct':(max(ratios)-1)*100}
  for label,g in [('baseline',b),('candidate',c)]:
   row[label+'_min_mcmd_s']=min(g['runs'])/1e6;row[label+'_max_mcmd_s']=max(g['runs'])/1e6
   for q in ['p50','p99']:
    row[label+'_'+q+'_ns']=st.median(g[q]);row[label+'_'+q+'_min_ns']=min(g[q]);row[label+'_'+q+'_max_ns']=max(g[q])
   row[label+'_max_latency_ns']=max(g['max'])
  rows.append(row)
  print(f"{size:5} {work:10} {row['baseline_mcmd_s']:.3f} -> {row['candidate_mcmd_s']:.3f} M/s ({row['throughput_change_pct']:+.1f}%) paired {row['paired_change_min_pct']:+.1f}..{row['paired_change_max_pct']:+.1f}% p99 {row['baseline_p99_ns']} -> {row['candidate_p99_ns']}")
alloc={}
for label in ['baseline','candidate']:
 data=[fields(l) for l in (out/f'{label}-allocations-1.txt').read_text().splitlines()];alloc[label]=data
 r=next(x for x in data if x['workload']=='replace' and x['initial_live']=='10000');print(label+' replacement allocation:',r)
 assert int(r['allocations'])==int(r['commands'])*(3 if label=='baseline' else 1)
(out/'summary.json').write_text(json.dumps({'rows':rows,'allocations':alloc},indent=2)+'\n')
with (out/'summary.csv').open('w') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
print('PASS: 1,440 throughput samples; all cross-revision outcomes/checksums match; allocation counts verified.')
