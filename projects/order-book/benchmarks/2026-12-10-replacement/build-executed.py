from pathlib import Path
import subprocess, tarfile, io, json, hashlib
repo=Path('/Users/Palmer/Documents/Projects/Order_Book')
root=Path('/tmp/order-book-comparison-2026-12-10');root.mkdir(exist_ok=False)
cmake=repo/'.tools/cmake-venv/bin/cmake';ctest=repo/'.tools/cmake-venv/bin/ctest'
revs={'baseline':'224203a4100f38b666180ff97ab6c7095d77dc8b','candidate':'23079eaed9f179cc3eb59433e9d33d5ead583a29'}
manifest={'revisions':revs,'builds':{}}
def run(args,log):
 with log.open('w') as out: subprocess.run([str(x) for x in args],stdout=out,stderr=subprocess.STDOUT,check=True)
for label,rev in revs.items():
 src=root/label;src.mkdir()
 archive=subprocess.check_output(['git','-C',str(repo),'archive',rev]);tarfile.open(fileobj=io.BytesIO(archive)).extractall(src)
 (src/'.tools').symlink_to(repo/'.tools',target_is_directory=True)
 for mode in ['release','sanitize']:
  build=root/(label+'-'+mode)
  print('Building '+label+' '+mode,flush=True)
  run([cmake,'-S',src,'-B',build,'-DCMAKE_BUILD_TYPE='+('Release' if mode=='release' else 'Debug'),'-DORDER_BOOK_SANITIZERS='+('OFF' if mode=='release' else 'ON'),'-DCMAKE_TOOLCHAIN_FILE='+str(src/'cmake/macos-local-llvm.cmake')],root/(label+'-'+mode+'-configure.txt'))
  run([cmake,'--build',build,'--parallel','4'],root/(label+'-'+mode+'-build.txt'))
  run([ctest,'--test-dir',build,'--output-on-failure'],root/(label+'-'+mode+'-tests.txt'))
  manifest['builds'][label+'-'+mode]={'tests':'passed','benchmark_sha256':hashlib.sha256((build/'order_book_benchmark').read_bytes()).hexdigest()}
  print('PASS '+label+' '+mode+' all tests',flush=True)
(root/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('Ready: '+str(root),flush=True)
