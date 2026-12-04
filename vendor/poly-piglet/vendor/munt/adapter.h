#pragma once
#include <algorithm>
#include <cstdint>
namespace MT32Emu {
using Bit8u=uint8_t; using Bit32u=uint32_t; using IntSample=int16_t;
using IntSampleEx=int32_t; using FloatSample=float;
enum ReverbMode { ROOM, HALL, PLATE, REVERB_MODE_TAP_DELAY };
enum RendererType { RendererType_BIT16S, RendererType_FLOAT };
struct Synth {
 template<class T> static void muteSampleBuffer(T* p, unsigned n){std::fill_n(p,n,T{});}
 static IntSample clipSampleEx(IntSampleEx x){return std::clamp(x,-32768,32767);}
};
}
