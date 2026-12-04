"""Run in an activated Emscripten environment. No author-specific paths."""
from pathlib import Path
import os,sys,shutil,subprocess
root=Path(__file__).resolve().parents[1]
os.chdir(root)
build_temp=root/'.build-tmp'
build_temp.mkdir(exist_ok=True)
for key in ['TMP','TEMP','TMPDIR']:os.environ[key]=str(build_temp)
sdk=os.environ.get('EMSDK')
driver=Path(sdk)/'upstream/emscripten/em++.py' if sdk else None
if driver and driver.exists(): compiler=[sys.executable,str(driver)]
else:
    executable=shutil.which('em++') or shutil.which('em++.bat')
    if not executable: sys.exit('Activate Emscripten (emsdk_env) first. The included dist build runs without the SDK.')
    compiler=[executable]
src=Path('vendor/eurorack')
sources=[]
for module in ['plaits','warps','beads']:
    sources += sorted(str(x) for x in (src/module/'dsp').rglob('*.cc'))
    sources += [str(src/module/'resources.cc')]
for folder in ['stmlib/dsp','stmlib/utils']:
    sources += sorted(str(x) for x in (src/folder).glob('*.cc'))
sources += sorted(str(x) for x in Path('vendor/odin2/Source/audio/Filters').glob('*.cpp'))
sources += ['src/newfx.cc','vendor/newfx/solina/sources/SolinaChorusStereo.cpp','vendor/newfx/solina/sources/dsp/Delay3PhaseStereo.cpp','vendor/newfx/solina/sources/bbd/bbd_line.cpp','vendor/newfx/solina/sources/bbd/bbd_filter.cpp','vendor/newfx/solina/gen/dsp/LFO3PhaseDual.cpp','vendor/newfx/solina/gen/dsp/Delay3PhaseDigitalStereo.cpp','vendor/newfx/stone/plugins/stone-phaser-stereo/gen/StonePhaserDsp.cpp','vendor/newfx/daisysp/Source/Control/phasor.cpp','src/core.cc','src/filter.cc','src/effects.cc','src/character.cc','src/mouse.cc','vendor/character/daisy/decimator.cpp','vendor/character/centaur/toms917/toms917.cpp','vendor/munt/BReverbModel.cpp','vendor/eurorack/rings/dsp/resonator.cc','vendor/eurorack/rings/resources.cc']
includes=['vendor/odin2/Source/audio/Filters','vendor/sst-filters/include','vendor/sst-basic-blocks/include','vendor/eurorack','vendor/newfx/solina/sources','vendor/newfx/solina/gen','vendor/newfx/daisysp/Source','vendor/newfx/daisysp/Source/Utility','vendor/character']
flags=['-std=c++20','-msimd128','-msse4.2','-O2','-DSIMDE_UNAVAILABLE','-DTEST','-DNDEBUG','-include','cstdio','-include','cstdlib']
flags+=['-I'+x for x in includes]
flags+=['--no-entry','-sEXPORTED_FUNCTIONS=_init,_engine,_blend,_grain_input,_granular,_filter_sample,_filter_reset,_fx_bus,_fx_process,_fx_reset,_fx_slot_process','-sINITIAL_MEMORY=33554432']
Path('dist').mkdir(exist_ok=True)
subprocess.run(compiler+flags+sources+['-o','dist/core.wasm'],check=True)
for f in Path('src').iterdir():
    if f.suffix in ['.js','.html','.css','.png']:shutil.copy2(f,Path('dist')/f.name)
shutil.copy2('docs/manifest.md','dist/about.txt')
shutil.copytree('licenses','dist/licenses',dirs_exist_ok=True)
print('Built dist/core.wasm and copied browser assets.')
