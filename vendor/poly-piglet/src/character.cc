#include "../vendor/character/pch.h"
#include "../vendor/character/centaur/GainStageProcessors/GainStageProc.cpp"
#include "../vendor/character/centaur/GainStageProcessors/PreAmpStage.cpp"
#include "../vendor/character/centaur/GainStageProcessors/ClippingStage.cpp"
#include "../vendor/character/centaur/GainStageProcessors/FeedForward2.cpp"
#include "../vendor/character/centaur/CommonProcessors/InputBufferProcessor.cpp"
#include "../vendor/character/centaur/CommonProcessors/ToneFilterProcessor.cpp"
#include "../vendor/character/centaur/CommonProcessors/OutputStageProcessor.cpp"
#include "../vendor/character/daisy/decimator.h"
#include "character.h"
void mouse_reset(int);
void mouse_process(float,float,float**,float**,int,int);
namespace {
constexpr float sr=48000;
#include "character-hp.h"
struct Centaur {
 AudioProcessorValueTreeState params;
 GainStageProc gain{params,sr};
 InputBufferProcessor input[2];ToneFilterProcessor tone[2];OutputStageProc output[2];
 HighPass dc[2];AudioBuffer<float> buffer{2,12};
 Centaur(){
  gain.reset(sr,12);
  for(int c=0;c<2;c++){input[c].prepare(sr);tone[c].prepare(sr);output[c].prepare(sr);dc[c].prepare(35,true);}
 }
 void process(float drive,float treble,float** in,float** out,int n){
  params.gain=drive;
  for(int c=0;c<2;c++){
   auto* x=buffer.getWritePointer(c);
   for(int i=0;i<n;i++)x[i]=.5f*in[c][i];
   input[c].processBlock(x,n);
   FloatVectorOperations::clip(x,x,-4.5f,4.5f,n);
  }
  gain.processBlock(buffer);
  for(int c=0;c<2;c++){
   auto* x=buffer.getWritePointer(c);
   tone[c].setTreble(treble);tone[c].processBlock(x,n);
   for(int i=0;i<n;i++)x[i]=std::clamp(-x[i],-13.1f,11.7f);
   output[c].setLevel(.5f);output[c].processBlock(x,n);
   for(int i=0;i<n;i++)out[c][i]=dc[c].process(x[i]);
  }
 }
};
Centaur* centaur[4]{};
daisysp::Decimator crusher[4][2];
}
void character_reset(int mode,int slot){
 if(mode==0)mouse_reset(slot);
 if(mode==1){delete centaur[slot];centaur[slot]=new Centaur{};}
 if(mode==2)for(auto& c:crusher[slot]){c.Init();c.SetBitcrushFactor(0);}
}
void character_process(int mode,float time,float tone,float** in,float** out,int n,int slot){
 if(mode==0)mouse_process(time,tone,in,out,n,slot);
 if(mode==1)centaur[slot]->process(time,tone,in,out,n);
 if(mode==2)for(int c=0;c<2;c++){
  crusher[slot][c].SetDownsampleFactor(time);crusher[slot][c].SetBitcrushFactor(tone);
  for(int i=0;i<n;i++)out[c][i]=crusher[slot][c].Process(in[c][i]);
 }
}
