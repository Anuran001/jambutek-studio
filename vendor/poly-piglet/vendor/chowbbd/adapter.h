#pragma once
#include <algorithm>
#include <array>
#include <complex>
#include <memory>
// Four-lane arithmetic adapter for the original JUCE-based BBD filter banks.
struct Lanes : std::array<float,4> {
 float sum() const {return (*this)[0]+(*this)[1]+(*this)[2]+(*this)[3];}
 Lanes operator*(float k) const {auto out=*this; for(auto& x:out)x*=k; return out;}
};
namespace juce {
using std::max;
template<class T> T jmax(T a,T b){return max(a,b);}
namespace dsp {template<class T> using SIMDRegister=Lanes;}
}
template<class T> struct SIMDComplex {
 Lanes _r{}, im{};
 SIMDComplex()=default;
 SIMDComplex(T r,T i){_r.fill(r);im.fill(i);}
 SIMDComplex(T* r,T* i){std::copy_n(r,4,_r.begin());std::copy_n(i,4,im.begin());}
 Lanes real() const{return _r;}
 template<class F> auto map_float(F f) const {Lanes out;for(int j=0;j<4;j++)out[j]=f(std::complex<T>(_r[j],im[j]));return out;}
 template<class F> auto map(F f) const {SIMDComplex out;for(int j=0;j<4;j++){auto z=f(std::complex<T>(_r[j],im[j]));out._r[j]=z.real();out.im[j]=z.imag();}return out;}
 static SIMDComplex fastExp(Lanes a){SIMDComplex z;for(int j=0;j<4;j++){z._r[j]=cosf(a[j]);z.im[j]=sinf(a[j]);}return z;}
 SIMDComplex operator*(T k) const {auto z=*this;z._r=_r*k;z.im=im*k;return z;}
 SIMDComplex operator*(SIMDComplex b) const {SIMDComplex z;for(int j=0;j<4;j++){z._r[j]=_r[j]*b._r[j]-im[j]*b.im[j];z.im[j]=im[j]*b._r[j]+_r[j]*b.im[j];}return z;}
 SIMDComplex operator+(SIMDComplex b) const {for(int j=0;j<4;j++){b._r[j]+=_r[j];b.im[j]+=im[j];}return b;}
 void operator+=(SIMDComplex b){*this=*this+b;}
};
template<class T> Lanes SIMDComplexMulReal(SIMDComplex<T> a,SIMDComplex<T> b){return (a*b)._r;}
#define JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(name)
#include "chowdsp_BBDFilterBank.h"
#include "chowdsp_BBDDelayLine.h"
