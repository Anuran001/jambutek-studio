#define SILT_MOUSE_ONLY
#include "../vendor/character/pch.h"
#include "../vendor/character/byod/mouse_drive/MouseDriveWDF.h"
namespace {
constexpr float sr=48000;
#include "character-hp.h"
struct Mouse {
 MouseDriveWDF w[2];HighPass dc[2];
 SmoothedValue<float,ValueSmoothingTypes::Multiplicative> resistance{1.f};
 SmoothedValue<float> volume;
 Mouse(){
  resistance.reset(sr,.025);volume.reset(sr,.05);
  for(int c=0;c<2;c++){w[c].prepare(sr);dc[c].prepare(15,false);}
 }
 void process(float drive,float gain,float** in,float** out,int n){
  resistance.setTargetValue(1.f+100000.f*std::pow(drive,5.f));
  volume.setTargetValue(gain<.01f?0.f:std::pow(10.f,(-24.f*(1-gain)-12.f)/20.f));
  for(int i=0;i<n;i++){
   float r=resistance.getNextValue(),v=volume.getNextValue();
   for(int c=0;c<2;c++){w[c].Rd_C4.setResistanceValue(r);out[c][i]=dc[c].process(w[c].process(in[c][i])*v);}
  }
 }
 void warm(float drive,float gain){
  float l[12]{},r[12]{};float* in[]={l,r};float o[2][12];float* out[]={o[0],o[1]};
  for(int i=0;i<40000;i+=12)process(drive,gain,in,out,12);
 }
};
Mouse* mouse[4]{};bool warmMouse[4]{true,true,true,true};
}
void mouse_reset(int slot){delete mouse[slot];mouse[slot]=new Mouse{};warmMouse[slot]=true;}
void mouse_process(float time,float tone,float** in,float** out,int n,int slot){if(warmMouse[slot]){mouse[slot]->warm(time,tone);warmMouse[slot]=false;}mouse[slot]->process(time,tone,in,out,n);}
