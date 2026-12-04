#include <cmath>
#include <algorithm>
#include "sst/filters/OBXDFilter.h"
namespace { sst::filters::QuadFilterUnitState state{}; int previous=-1; }
extern "C" void filter_reset(){state={};state.active[0]=-1;previous=-1;}
extern "C" float filter_sample(int mode,int steep,float hz,float resonance,float sample,float drive){
 using namespace sst::filters::OBXDFilter;
 mode=std::clamp(mode,0,3);const bool four=mode==0&&steep;const int type=four?4:mode;
 if(type!=previous){filter_reset();previous=type;}
 const auto coeff=[](int i,float x){state.C[i]=_mm_set1_ps(x);};
 const float g=std::tan(3.14159265358979323846f*std::clamp(hz,20.f,20000.f)/48000.f);
 resonance=std::clamp(resonance,0.f,1.f);
 if(four){const float r=(970.f/44000.f)*std::sqrt(44000.f/48000.f);coeff(g24,g);coeff(R24,3.5f*resonance);coeff(rcor24,r);coeff(rcor24inv,1.f/r);}
 else{coeff(g12,g);coeff(R12,1.f-resonance);coeff(multimode,mode==0?0.f:mode==1?1.f:.5f);coeff(bandpass,mode==2?1.f:0.f);coeff(self_osc_push,0.f);}
 // Host input gain drives the original nonlinear OB-Xd model.
 const float gain=std::pow(10.f,std::clamp(drive,0.f,2.f)*.5f);
 auto x=_mm_set1_ps(sample*gain);auto y=four?process_4_pole<LP24>(&state,x):process_2_pole(&state,x);
 return _mm_cvtss_f32(y)/std::sqrt(gain);
}
