$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$root=if($env:SILT_SOURCES){$env:SILT_SOURCES}else{"$env:USERPROFILE/Desktop/Synth Sources"}
$src=(Resolve-Path vendor/eurorack).Path
$env:EM_CACHE=(Join-Path (Get-Location) '.build-cache')
if (!(Test-Path "$env:EM_CACHE/sysroot")){Copy-Item "$root/emsdk/upstream/emscripten/cache" $env:EM_CACHE -Recurse}
$env:TEMP=$env:TMP=$env:EM_CACHE
$sourceFiles=@('plaits','warps','beads') | ForEach-Object { (Get-ChildItem "$src/$_/dsp" -Recurse -Filter *.cc).FullName; "$src/$_/resources.cc" }
$sourceFiles+=(Get-ChildItem "$src/stmlib/dsp","$src/stmlib/utils" -Filter *.cc).FullName
$sourceFiles+=(Get-ChildItem vendor/odin2/Source/audio/Filters -Filter *.cpp).FullName
& "$root/emsdk/python/3.13.3_64bit/python.exe" "$root/emsdk/upstream/emscripten/em++.py" -std=c++20 -msimd128 '-msse4.2' -Ivendor/odin2/Source/audio/Filters -Ivendor/sst-filters/include -Ivendor/sst-basic-blocks/include -O2 -DSIMDE_UNAVAILABLE -DTEST -DNDEBUG -include cstdio -include cstdlib "-I$src" src/newfx.cc vendor/newfx/solina/sources/SolinaChorusStereo.cpp vendor/newfx/solina/sources/dsp/Delay3PhaseStereo.cpp vendor/newfx/solina/sources/bbd/bbd_line.cpp vendor/newfx/solina/sources/bbd/bbd_filter.cpp vendor/newfx/solina/gen/dsp/LFO3PhaseDual.cpp vendor/newfx/solina/gen/dsp/Delay3PhaseDigitalStereo.cpp vendor/newfx/stone/plugins/stone-phaser-stereo/gen/StonePhaserDsp.cpp vendor/newfx/daisysp/Source/Control/phasor.cpp -Ivendor/newfx/solina/sources -Ivendor/newfx/solina/gen -Ivendor/newfx/daisysp/Source -Ivendor/newfx/daisysp/Source/Utility src/core.cc src/filter.cc src/effects.cc src/character.cc src/mouse.cc -Ivendor/character vendor/character/daisy/decimator.cpp vendor/character/centaur/toms917/toms917.cpp vendor/munt/BReverbModel.cpp vendor/eurorack/rings/dsp/resonator.cc vendor/eurorack/rings/resources.cc @sourceFiles --no-entry '-sEXPORTED_FUNCTIONS=_init,_engine,_blend,_grain_input,_granular,_filter_sample,_filter_reset,_fx_bus,_fx_process,_fx_reset,_fx_slot_process' '-sINITIAL_MEMORY=33554432' -o dist/core.wasm
if ($LASTEXITCODE){exit $LASTEXITCODE}
Copy-Item src/*.js,src/*.html,src/*.css,src/*.png dist -Force






Copy-Item docs/manifest.md dist/about.txt -Force
New-Item -ItemType Directory -Force dist/licenses | Out-Null
Copy-Item licenses/* dist/licenses -Force






