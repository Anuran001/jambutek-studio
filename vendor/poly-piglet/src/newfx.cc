// Host ports for Junologue and BYOD; original source and revisions in vendor/newfx.
// Solina, Stone Phaser and Daisy pitch DSP are compiled from upstream sources.
#include <algorithm>
#include <array>
#include <cmath>
#include <memory>
#include <cstring>
#include <vector>
#include "newfx.h"
#include "../vendor/newfx/solina/sources/SolinaChorusStereo.h"
#include "../vendor/newfx/stone/plugins/stone-phaser-stereo/gen/StonePhaserDsp.hpp"
#include "../vendor/newfx/daisysp/Source/Effects/pitchshifter.h"
namespace {
constexpr float pi=3.14159265358979323846f;
struct Delay {
 std::vector<float> b;int pos=0;float prev=0;
 explicit Delay(int n=4096):b(n,0){}
 float at(int age)const{return b[(pos-age+(int)b.size()*2)%(int)b.size()];}
 void push(float x){b[pos]=x;pos=(pos+1)%b.size();}
 float read(float d,int order=1)const{
  d=std::clamp(d,1.f,float(b.size()-8));int age=int(d);float frac=d-age;
  if(order==1)return std::lerp(at(age),at(age+1),frac);
  int start=age-(order/2);float x=frac+order/2,y=0;
  for(int j=0;j<=order;j++){float w=1;for(int k=0;k<=order;k++)if(j!=k)w*=(x-k)/float(j-k);y+=w*at(start+j);}
  return y;
 }
 float thiran(float d){int n=int(d);float f=d-n;if(f<.618f&&n>=1){--n;f+=1;}float a=(1-f)/(1+f),y=at(n+1)+a*(at(n)-prev);prev=y;return y;}
};
struct SVF {
 float s1=0,s2=0,g=0,k=1.41421356237f;
 void set(float hz,float fs=48000){g=std::tan(pi*hz/fs);}
 float process(float x,bool high=false){float v1=(s1+g*(x-s2))/(1+g*(g+k)),v2=s2+g*v1;s1=2*v1-s1;s2=2*v2-s2;return high?x-k*v1-v2:v2;}
};
struct OnePole {float z=0,x0=0,k=0;void set(float hz){k=std::tan(pi*hz/48000);}
 float process(float x){float y=(k*(x+x0)+(1-k)*z)/(1+k);x0=x;return z=y;}};
struct Juno {
 Delay delay{1024};OnePole pre,post[2];uint32_t phase[2]{0x80000000u,0x80000000u};
 void process(float a,float b,float** in,float** out,int n){
  int mode=std::clamp(int(std::round(a*2)),0,2);float gain[2]{mode==0?1.f:mode==1?.70710678f:0.f,mode==2?1.f:mode==1?.70710678f:0.f};
  pre.set(2000+21500*b*b);for(auto& f:post)f.set(6000+17500*b*b);
  for(int i=0;i<n;i++){
   float x=in[0][i]+in[1][i];x=x*(27+x*x)/(27+9*x*x);delay.push(pre.process(x));
   float wet[2]{};
   for(int m=0;m<2;m++){
    phase[m]+=uint32_t((m?.863:.513)*4294967296.0/48000.0);
    float ph=std::abs(float(int32_t(phase[m]))/2147483648.f);
    wet[0]+=gain[m]*delay.read((.00154f+.00361f*ph)*48000);
    wet[1]+=gain[m]*delay.read((.00151f+.00389f*(1-ph))*48000);
   }
   for(int ch=0;ch<2;ch++)out[ch][i]=post[ch].process(wet[ch]);
  }
 }
};
struct Flanger {
 Delay delays[2];SVF lineLP[2],aa[2],dc[2];float phase=0,fb[2]{},smooth=0;
 Flanger(){for(int c=0;c<2;c++){lineLP[c].set(10000);aa[c].set(12000);dc[c].set(60);}}
 void process(float a,float b,float** in,float** out,int n){
  const float rate=.5f*std::pow(80.f,a),target=.5f*std::sqrt(b);
  for(int i=0;i<n;i++){
   smooth+=std::clamp(target-smooth,-1.f/480,1.f/480);
   for(int c=0;c<2;c++){
    // BYOD Clean mode, original default 2 ms Amount / 1 ms Offset.
    float d=96+24*(1+.95f*std::sin(phase+c*pi*.5f));
    delays[c].push(std::tanh(.75f*in[c][i]-fb[c]));
    out[c][i]=aa[c].process(lineLP[c].process(delays[c].read(d,5)));
    fb[c]=dc[c].process(smooth*out[c][i],true);
   }
   phase=std::fmod(phase+2*pi*rate/48000,2*pi);
  }
 }
};
struct AP {Delay d{256};float process(float x,float delay,float g){float y=d.thiran(delay);x+=g*y;d.push(x);return y-g*x;}};
struct NestedAP {Delay d{256};AP nested;float process(float x,float delay,float g){float y=nested.process(d.thiran(delay),delay,g);x+=g*y;d.push(x);return y-g*x;}};
struct Biquad {
 float b0=1,b1=0,b2=0,a1=0,a2=0,z1=0,z2=0;
 void low(float hz,float q){float k=std::tan(pi*hz/48000),s=1/(1+k/q+k*k);b0=k*k*s;b1=2*b0;b2=b0;a1=2*(k*k-1)*s;a2=(1-k/q+k*k)*s;}
 float run(float x){float y=b0*x+z1;z1=b1*x-a1*y+z2;z2=b2*x-a2*y;return y;}
};
// chowdsp calcFirstOrderShelf, with low gain 1 and an 800 Hz transition.
struct Shelf {
 float b0=1,b1=0,a1=0,z=0;
 void set(float gain){float r=1/std::sqrt(gain),k=1/std::tan(pi*800/24000),d=r*k+1;b0=(gain*r*k+1)/d;b1=(1-gain*r*k)/d;a1=(1-r*k)/d;}
 float process(float x){float y=b0*x+z;z=b1*x-a1*y;return y;}
};
struct Spring {
 Delay delay[2]{Delay(8192),Delay(8192)};
 Delay refl[2][4];NestedAP ap[4][16];SVF dc[2],lp[2];Shelf shelf[2];
 Biquad down[2][4],up[2][4];float z[2]{},held[2]{};int tick=0;
 Spring(){for(int c=0;c<2;c++){dc[c].set(40,24000);for(int j=0;j<4;j++){float q=1/(2*std::cos(pi*(2*j+1)/16));down[c][j].low(10800,q);up[c][j].low(10800,q);}}}
 void process(float time,float tone,float** in,float** out,int n){
  // BYOD spring topology at 24 kHz. Fixed Size/Spin=.5, Reflections=1,
  // Chaos=0, Shake=false. Host maps Time=Decay and Tone=inverse Damping.
  constexpr float size=.5f,fs=24000,ds=1000+size*.099f*fs,ad=(.35f+3*size)*fs/1000;
  float damping=1-tone,t60=.5f*std::pow(9.f,.95f*time-.7f*(1-size*size));
  float feedback=std::pow(.001f,ds/(t60*fs)),shelfGain=std::pow(10.f,(-3-9*damping)/20);
  float times[4]{.07f,.17f,.23f,.29f},gains[4];
  for(int j=0;j<4;j++)gains[j]=std::pow(.001f*std::pow(10.f,.95f),times[j]*size/t60)*.23f*.95f*(.735f+.235f*size);
  for(auto& f:lp)f.set(4000*std::pow(11520.f/4000,tone),fs);
  for(auto& f:shelf)f.set(shelfGain);
  for(int i=0;i<n;i++){
   float x[2];for(int c=0;c<2;c++){x[c]=in[c][i];for(auto& f:down[c])x[c]=f.run(x[c]);}
   if(!(tick&1))for(int c=0;c<2;c++){
    float y=dc[c].process(std::tanh(x[c]-feedback*delay[c].read(ds,3)),true),back=z[c];
    for(int j=0;j<16;j++){y=ap[2*c][j].process(y,ad,.3f);back=ap[2*c+1][j].process(back,ad,-.3f);}
    delay[c].push(back);
    float r[4],sum=0,reflection=0;for(int j=0;j<4;j++){r[j]=refl[c][j].read(times[j]*size*fs,3);sum+=r[j];}
    for(int j=0;j<4;j++)reflection+=(r[j]-.5f*sum)*gains[j]*.25f;
    reflection=shelf[c].process(reflection);
    y-=reflection;for(auto& d:refl[c])d.push(y);held[c]=z[c]=lp[c].process(y);
   }
   for(int c=0;c<2;c++){float y=(tick&1)?0:2*held[c];for(auto& f:up[c])y=f.run(y);out[c][i]=y;}
   ++tick;
  }
 }
};
struct Rack {
 std::unique_ptr<Juno> juno;std::unique_ptr<Flanger> flange;std::unique_ptr<Spring> spring;
 std::unique_ptr<daisysp::PitchShifter[]> pitch;std::unique_ptr<SolinaChorusStereo> solina;std::unique_ptr<StonePhaserDsp> stone;
};
Rack racks[4];
}
void newfx_reset(int slot,int mode){
 auto& r=racks[slot];r=Rack{};
 if(mode==0)r.juno=std::make_unique<Juno>();
 if(mode==1)r.flange=std::make_unique<Flanger>();
 if(mode==2)r.spring=std::make_unique<Spring>();
 if(mode==3){r.pitch.reset(new daisysp::PitchShifter[2]);for(int c=0;c<2;c++){
  // Upstream Init leaves several arithmetic fields uninitialised. Zero the
  // trivially-copyable storage first, then use its normal Init and setters.
  std::memset(&r.pitch[c],0,sizeof(daisysp::PitchShifter));r.pitch[c].Init(48000,true);
 }}
 if(mode==4){r.solina=std::make_unique<SolinaChorusStereo>();r.solina->init(48000);r.solina->setEnabled(true);r.solina->setAnalogMode(true);}
 if(mode==5){r.stone=std::make_unique<StonePhaserDsp>();r.stone->init(48000);r.stone->clear();r.stone->set_mix(100);r.stone->set_stereo_phase(90);}
}
void newfx_process(int slot,int mode,float a,float b,float amount,float** in,float** out,int n){
 auto& r=racks[slot];
 if(mode==0)r.juno->process(a,b,in,out,n);
 if(mode==1)r.flange->process(a,b,in,out,n);
 if(mode==2)r.spring->process(a,b,in,out,n);
 if(mode==3)for(int c=0;c<2;c++){r.pitch[c].SetTransposition(std::round(a*48)-24);r.pitch[c].SetDelSize(512+int(b*15872));for(int i=0;i<n;i++)out[c][i]=r.pitch[c].Process(in[c][i]);}
 if(mode==4){r.solina->getLfo().set_rate1(3+6*a);r.solina->getLfo().set_rate2(.3f+.6f*a);r.solina->getLfo().set_globaldepth(100*b);const float* input[]{in[0],in[1]};r.solina->process(input,out,n);}
 if(mode==5){r.stone->set_lfo_frequency(.01f*std::pow(500.f,a));r.stone->set_feedback_depth(99*b);r.stone->process(in[0],in[1],out[0],out[1],n);}
}
