#include "plaits/dsp/voice.h"
#include "warps/dsp/modulator.h"
#include "beads/dsp/processor.h"
#include <algorithm>
#include "lode.h"
static lode::Voice lodeVoices[12];
static plaits::Voice voices[12];
alignas(16) static uint8_t arenas[12][65536];
static warps::Modulator cross;
static beads::Processor grains;
static uint8_t tape[3][262144];
static uint16_t reverb[32768];
static plaits::Voice::Frame frames[12][12];
static warps::ShortFrame win[12],wout[12];
static beads::FloatFrame input[12],output[12];
static int currentQuality = 0;
static stmlib::GateFlags lastGate = 0;
extern "C" {
void init(){
 currentQuality = 0;
 lastGate = 0;
 lode::initTable();
 for(auto& voice:lodeVoices) voice=lode::Voice{};
 for(int i=0;i<12;i++){stmlib::BufferAllocator a(arenas[i],65536);voices[i].Init(&a);}
 cross.Init(48000);
 uint8_t* b[]={tape[0],tape[1],tape[2]};grains.Init(b,reverb);
}
void* engine(int id,int model,float note,float h,float t,float m,int gate){
 if(model==24){
   lodeVoices[id].render(440.*std::exp2((note-69.)/12.),h,t,m,frames[id]);
   return frames[id];
 }
 plaits::Patch p={};p.note=note;p.engine=model;p.harmonics=h;p.timbre=t;p.morph=m;p.decay=.6;p.lpg_colour=.6;
 plaits::Modulations mod={};mod.trigger=gate;mod.trigger_patched=true;mod.level_patched=true;mod.level=1;
 voices[id].Render(p,mod,frames[id],12);return frames[id];
}
void* blend(int algo, float timbre) {
 auto params = cross.mutable_parameters();
 params->modulation_algorithm = algo / 8.f;
 params->modulation_parameter = timbre;
 params->carrier_shape = 0;
 params->channel_drive[0] = params->channel_drive[1] = 1.f;
 for (int i = 0; i < 12; ++i) {
   win[i].l = static_cast<short>(std::clamp(input[i].l * 32768.f, -32768.f, 32767.f));
   win[i].r = static_cast<short>(std::clamp(input[i].r * 32768.f, -32768.f, 32767.f));
 }
 cross.Process(win, wout, 12);
 return wout;
}
void* grain_input(){return input;}
void* granular(float pos,float size,float density,float mix,int freeze,float pitch,float shape,float feedback,float verb,int seed,int mode,int gate,int quality){
 if(quality!=currentQuality){grains.Configure(quality?beads::Processor::MEDIA_CLEAN_TAPE:beads::Processor::MEDIA_DIGITAL,false);currentQuality=quality;}
 beads::Parameters p={};p.time.base=pos;p.size.base=size;p.pitch.base=pitch;p.shape.base=shape;
 beads::ModulatedParameter d={};d.base=density;
 beads::Processor::MixParameters m={};m.feedback=feedback;m.dry_wet=mix;m.reverb_amount=verb;
 bool frozen[12];std::fill_n(frozen,12,freeze!=0);
 stmlib::GateFlags gates[12];for(auto &g:gates){lastGate=stmlib::ExtractGateFlags(lastGate,gate||seed);g=lastGate;}
 auto state=(mode==1||mode==0)?beads::SEED_BUTTON_STATE_LOCKED:(gate||seed)?beads::SEED_BUTTON_STATE_ON:beads::SEED_BUTTON_STATE_OFF;
 if(mode==3||seed){d.base=.5f;if(seed)state=beads::SEED_BUTTON_STATE_ON;}
 grains.Process(state,mode==1?gates:nullptr,frozen,d,p,m,input,output,12);return output;
}
}



