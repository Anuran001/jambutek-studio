#pragma once
// Minimal host adapter. Original circuit files remain unchanged.
// JUCE smoothing is compiled directly; the oversampler below ports its 2x IIR path.
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <functional>
#include <memory>
#include <type_traits>
#include <vector>
#define JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(T)
#define JUCE_DEPRECATED(x) x
#define JUCE_DEPRECATED_WITH_BODY(x,body) x body
#define jassert(x) ((void)0)
template<class T> T jlimit(T lo,T hi,T x){return std::clamp(x,lo,hi);}
template<class T> T jmax(T a,T b){return std::max(a,b);}
namespace juce {
template<class T> class AudioBuffer {
 std::vector<T> d[2]; int n=0;
public:
 AudioBuffer()=default;
 AudioBuffer(int channels,int samples){setSize(channels,samples);}
 void setSize(int,int samples){n=samples;for(auto& c:d)c.resize(n);}
 int getNumSamples() const{return n;} int getNumChannels() const{return 2;}
 T* getWritePointer(int c){return d[c].data();}
 const T* getReadPointer(int c)const{return d[c].data();}
 void applyGain(T g){for(auto& c:d)for(auto& x:c)x*=g;}
 void clear(){for(auto& c:d)std::fill(c.begin(),c.end(),T(0));}
};
struct FloatVectorOperations {
 template<class T> static void copy(T* d,const T* s,int n){std::copy_n(s,n,d);}
 template<class T> static void multiply(T* d,T x,int n){for(int i=0;i<n;i++)d[i]*=x;}
 template<class T> static void multiply(T* d,const T* s,T x,int n){for(int i=0;i<n;i++)d[i]=s[i]*x;}
 template<class T> static void add(T* d,const T* s,int n){for(int i=0;i<n;i++)d[i]+=s[i];}
 template<class T> static void clip(T* d,const T* s,T lo,T hi,int n){for(int i=0;i<n;i++)d[i]=std::clamp(s[i],lo,hi);}
};
struct AudioProcessorValueTreeState {
 std::atomic<float> gain{.5f};
 std::atomic<float>* getRawParameterValue(const char*){return &gain;}
};
namespace dsp {
template<class T> class AudioBlock {
 AudioBuffer<T>* b;
public:
 AudioBlock(AudioBuffer<T>& buf):b(&buf){}
 int getNumSamples()const{return b->getNumSamples();}
 int getNumChannels()const{return 2;}
 T* getChannelPointer(int c)const{return b->getWritePointer(c);}
};
template<class T> class LookupTableTransform {
 std::vector<T> table; T scale=0,offset=0;
public:
 void initialise(const std::function<T(T)>& f,T lo,T hi,size_t n){
  table.resize(n+1);scale=T(n-1)/(hi-lo);offset=-lo*scale;
  for(size_t i=0;i<n;i++)table[i]=f(std::clamp(lo+(hi-lo)*T(i)/T(n-1),lo,hi));
  table[n]=table[n-1];
 }
 T processSampleUnchecked(T x)const{
  T index=scale*x+offset;auto i=size_t(index);T fract=index-T(i);
  return table[i]+fract*(table[i+1]-table[i]);
 }
};
}
}
#include "juce/juce_SmoothedValue.h"
#include "oversampling.h"
using namespace juce;
#ifndef SILT_MOUSE_ONLY
#include "utils/WDF/wdf_t.h"
#include "utils/chowdsp_IIRFilter.h"
#include "utils/chowdsp_BilinearUtils.h"
#include "centaur/toms917/toms917.hpp"
#else
#include "wdf/include/chowdsp_wdf/chowdsp_wdf.h"
#include "math/include/math_approx/math_approx.hpp"
namespace wdft=chowdsp::wdft;

#endif


