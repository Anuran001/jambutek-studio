#include <cmath>
#include <cstdlib>
#include <cstdint>
#include <algorithm>
#include <new>
#include "character.h"
#include "newfx.h"
#include "../vendor/airwindows/AutoPan/AutoPan.dsp.h"
#include "../vendor/munt/BReverbModel.h"
#include "../vendor/chowbbd/adapter.h"
#include "warps/dsp/quadrature_transform.h"
#include "warps/resources.h"

namespace {
constexpr int frames=12, tapeSize=262144;
float bus[2][frames], wet[2][frames];
float* in[]={bus[0],bus[1]};
float* out[]={wet[0],wet[1]};
struct EffectState {
int characterSlot=0,selectedGroup=-1,selectedMode=-1;
AutoPan pan;
warps::QuadratureTransform quadrature[2];
MT32Emu::BReverbModel* rooms[3]{};
chowdsp::BBD::BBDDelayLine<4096> bbd[2];
float bbdFeedback[2], previousTime=-1;
float tape[2][tapeSize],tone[2];
float digital[2][tapeSize],delayLow[2],delayHigh[2];
int digitalPos;
int tapePos;
double motorPhase,shiftPhase;
float shifted[2],oldRoom[2],reverbTone[2];

int active[5]={-1,-1,-1,-1,-1};

void resetMode(int group,int mode){
 if(group==4)newfx_reset(characterSlot,mode);
 if(group==0)character_reset(mode,characterSlot);
 if(group==1){
   if(mode==0)new(&pan) AutoPan{};
   else {for(auto& q:quadrature)q.Init(warps::lut_ap_poles,LUT_AP_POLES_SIZE);
         shifted[0]=shifted[1]=0;shiftPhase=0;}
 }
 if(group==2){
   if(mode==0){for(auto& line:bbd){line=chowdsp::BBD::BBDDelayLine<4096>{};line.prepare(48000);line.setFilterFreq(3800);}
     bbdFeedback[0]=bbdFeedback[1]=0;previousTime=-1;}
   if(mode==1){for(auto& ch:tape)std::fill_n(ch,tapeSize,0);
     tapePos=0;motorPhase=0;tone[0]=tone[1]=0;}
   if(mode>=2){for(auto& ch:digital)std::fill_n(ch,tapeSize,0);
     digitalPos=0;delayLow[0]=delayLow[1]=delayHigh[0]=delayHigh[1]=0;}
 }
 if(group==3){
   auto& room=rooms[mode];
   if(!room){
     const int models[]={2,1,0}; // Munt plate, hall, room.
     room=MT32Emu::BReverbModel::createBReverbModel(MT32Emu::ReverbMode(models[mode]),true,MT32Emu::RendererType_FLOAT);
     room->open();
   }
   room->mute();
   oldRoom[0]=oldRoom[1]=reverbTone[0]=reverbTone[1]=0;
 }
}

float tapeRead(int ch,float delay){
 float pos=tapePos-std::clamp(delay,1.f,float(tapeSize-2));
 int start=int(floorf(pos));float fraction=pos-start;
 return std::lerp(tape[ch][start&(tapeSize-1)],tape[ch][(start+1)&(tapeSize-1)],fraction);
}
float digitalRead(int ch,float duration){
 float pos=digitalPos-std::clamp(duration,1.f,float(tapeSize-2));
 int start=int(floorf(pos));float fraction=pos-start;
 return std::lerp(digital[ch][start&(tapeSize-1)],digital[ch][(start+1)&(tapeSize-1)],fraction);
}
void delay(int mode,float feedbackAmount,float duration){
 if(mode==0){
   if(duration!=previousTime){for(auto& line:bbd)line.setDelayTime(duration/48000);previousTime=duration;}
   for(int i=0;i<frames;i++)for(int c=0;c<2;c++)
     wet[c][i]=bbdFeedback[c]=bbd[c].process(tanhf(bus[c][i]+.9f*feedbackAmount*bbdFeedback[c]));
 }else if(mode==1){
   // Fixed playback head 1, with a shared tape-speed modulation.
   for(int i=0;i<frames;i++){
     float delay=duration;
     delay/=1+.0025*(.75*sin(motorPhase)+.18*sin(17*motorPhase));
     motorPhase=fmod(motorPhase+.00008,6.2831853);
     for(int c=0;c<2;c++){
       float echoes=tapeRead(c,delay);
       tone[c]+=.38f*(echoes-tone[c]);wet[c][i]=tone[c];
       tape[c][tapePos]=tanhf(bus[c][i]+feedbackAmount*.94f*tone[c]);
     }
     tapePos=(tapePos+1)&(tapeSize-1);
   }
 }else if(mode>=2){
   // Filtered Delay: broad, audible repeats. Ping Pong: Tone sets feedback.
   // Dub Echo follows Calf Vintage Delay's delayed tap -> medium filter ->
   // feedback buffer topology, adapted to SILT's fixed three parameter knobs.
   const float filterTone=mode==3?.68f:feedbackAmount;
   const float lowHz=mode==4?600.f*powf(10.f,filterTone):1200.f*powf(12.f,filterTone);
   const float highHz=mode==4?40.f*powf(8.f,filterTone):18.f*powf(12.f,filterTone);
   const float lp=1.f-expf(-6.2831853f*lowHz/48000.f);
   const float hp=1.f-expf(-6.2831853f*highHz/48000.f);
   const float feedback=mode==2?.78f:mode==3?.12f+.82f*feedbackAmount:.80f;
   for(int i=0;i<frames;i++){
     float repeat[2];
     for(int c=0;c<2;c++){
       float tap=digitalRead(c,duration);
       delayLow[c]+=lp*(tap-delayLow[c]);
       delayHigh[c]+=hp*(delayLow[c]-delayHigh[c]);
       repeat[c]=delayLow[c]-delayHigh[c];
       wet[c][i]=repeat[c];
     }
     for(int c=0;c<2;c++){
       const int source=mode==3?1-c:c;
       float written=bus[c][i]+feedback*repeat[source];
       digital[c][digitalPos]=mode==4?tanhf(written*1.25f)/1.25f:written;
     }
     digitalPos=(digitalPos+1)&(tapeSize-1);
   }
 }
}
void reverb(int mode,float decay,float brightness){
 auto* room=rooms[mode];
 room->setParameters(lroundf(decay*7),7);
 const float cutoff=600.f*powf(24.f,brightness);
 const float damping=1.f-expf(-6.2831853f*cutoff/48000.f);
 // Run the original reverb at 32 kHz with a stereo 48 kHz host bus.
 for(int i=0;i<frames;i+=3){
   float l[]={bus[0][i],.5f*(bus[0][i+1]+bus[0][i+2])};
   float r[]={bus[1][i],.5f*(bus[1][i+1]+bus[1][i+2])},wl[2],wr[2];
   room->process(l,r,wl,wr,2);
   for(int c=0;c<2;c++){
     const float* w=c?wr:wl;
     wet[c][i]=std::lerp(oldRoom[c],w[0],.66f);
     wet[c][i+1]=std::lerp(w[0],w[1],.33f);
     wet[c][i+2]=oldRoom[c]=w[1];
   }
 }
 for(int c=0;c<2;c++)for(int i=0;i<frames;i++){
   reverbTone[c]+=damping*(wet[c][i]-reverbTone[c]);
   wet[c][i]=reverbTone[c];
 }

}
void process(int g,int m,float a,float b,float aux,float level,float timing){
 if(active[g]!=m){resetMode(g,m);active[g]=m;}
 if(g==0)character_process(m,a,b,in,out,frames,characterSlot);
 if(g==1&&m==0){pan.phaseStep=timing*6.283185307179586/48000;
   pan.B=.5f+.5f*b;pan.C=0;pan.D=1;pan.process(in,out,frames);}
 if(g==1&&m==1){
   float signedRate=2*a-1, hz=std::copysign(250*powf(fabsf(signedRate),3),signedRate);
   for(int i=0;i<frames;i++){
     shiftPhase=std::remainder(shiftPhase+hz*6.283185307/48000,6.283185307);
     for(int c=0;c<2;c++){float re,im;quadrature[c].Process(bus[c][i]+.8f*b*shifted[c],&re,&im);
       shifted[c]=tanhf(re*cos(shiftPhase)-im*sin(shiftPhase));wet[c][i]=.5f*(bus[c][i]+shifted[c]);}
   }
 }
 if(g==2)delay(m,b,timing);
 if(g==3)reverb(m,a,b);
 if(g==4)newfx_process(characterSlot,m,a,b,level,in,out,frames);
 for(int c=0;c<2;c++)for(int i=0;i<frames;i++)
   bus[c][i]=(g==2||g==3||(g==4&&m==2)) ? bus[c][i]+wet[c][i]*level : std::lerp(bus[c][i],wet[c][i],level);
}

};
EffectState racks[4];
}
extern "C" float* fx_bus(){return bus[0];}
extern "C" void fx_reset(){for(auto& r:racks){std::fill_n(r.active,5,-1);r.selectedGroup=r.selectedMode=-1;}}
extern "C" void fx_process(int g,int m,float a,float b,float aux,float level,float timing){racks[0].process(g,m,a,b,aux,level,timing);}
extern "C" void fx_slot_process(int slot,int g,int m,float a,float b,float aux,float level,float timing){
 if(slot<0||slot>2||g<0||g>4)return;
 auto& r=racks[slot+1];r.characterSlot=slot+1;
 if(r.selectedGroup!=g||r.selectedMode!=m){r.active[g]=-1;r.selectedGroup=g;r.selectedMode=m;}
 r.process(g,m,a,b,aux,level,timing);
}

