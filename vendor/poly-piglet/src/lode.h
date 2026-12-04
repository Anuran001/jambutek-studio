// Oscillator section adapted from Fors Lode, poly.monobass.maxpat.
// Upstream source and MIT notice are in vendor/lode.
#pragma once
#include <algorithm>
#include <cmath>

namespace lode {
constexpr int tableSize = 4096;
inline float table[tableSize + 1];

inline void initTable() {
  for (int i = 0; i <= tableSize; ++i)
    table[i] = std::sin(6.283185307179586 * i / tableSize);
}
inline double sine(double phase) {
  const double index = (phase - std::floor(phase)) * tableSize;
  const int i = static_cast<int>(index);
  const int wrapped = i & (tableSize - 1);
  return table[wrapped] + (table[wrapped + 1] - table[wrapped]) * (index - i);
}
inline double factor(double hz, double scale) {
  const double x = .5 - hz / 48000.;
  return scale * x * x * x * x;
}
struct Operator {
  double phase = 0, history = 0;
  double sample(double hz, double offset, double pm, double feedback) {
    phase += hz / 48000.;
    phase -= std::floor(phase);
    double out = sine(phase - .25 + offset + history + pm);
    if (feedback) {
      double modulation = feedback > 0 ? out : out * out;
      history = .5 * (history + modulation * feedback * factor(hz,13));
    }
    return out;
  }
};
struct Pulse {
  Operator widthMod, doubleMod, carrier;
  double sample(double hz, double width, double amount) {
    const double pw = widthMod.sample(-hz,.40,0,0) * (width+.02) * amount;
    const double pulse = doubleMod.sample(2*hz,0,pw*.8,.375) * .145 * amount;
    return carrier.sample(hz,0,pulse+pw*.41,-.24);
  }
};
struct Saw {
  Operator mod, carrier;
  double sample(double hz,double amount) {
    const double shaper=mod.sample(hz,.0795,0,.4)*.2*amount;
    return carrier.sample(hz,.0795,shaper,.3);
  }
};
struct Voice {
  Saw saw, detunedSaw;
  Pulse pulse, detunedPulse, sub1, sub2;
  double shape=0, detune=0, sub=0, detuneMix=0;

  void render(double hz, double targetShape, double targetDetune, double targetSub,
              plaits::Voice::Frame* frames) {
    for(int i=0;i<12;++i){
      shape += .005*(targetShape-shape);
      detune += .005*(targetDetune-detune);
      sub += .005*(targetSub-sub);
      detuneMix += .0001*(std::min(1.,12*detune*10000)-detuneMix);
      const double type=std::clamp((targetDetune-.05)*20.,0.,1.);
      const double second=hz*std::exp2(detune*type)+128*detune*(1-type);
      const double width=std::max(0.,2*shape-1), shapeMix=std::min(1.,2*shape);
      const double baseFactor=factor(hz,14), secondFactor=factor(second,14);
      const double sawMix=saw.sample(hz,baseFactor)+detuneMix*detunedSaw.sample(second,secondFactor);
      const double pulseMix=pulse.sample(hz,width,baseFactor)+detuneMix*detunedPulse.sample(second,width,secondFactor);
      const double lowFactor=factor(hz*.5,14);
      const double low=sub1.sample(hz*.5,0,lowFactor)*std::min(1.,sub*2);
      const double deep=sub2.sample(hz*.25,0,lowFactor);
      const double osc=sawMix+(pulseMix-sawMix)*shapeMix+low+(deep-low)*std::max(0.,sub*2-1);
      // Three oscillator layers can sum to three times full scale.
      frames[i].out=static_cast<short>(std::clamp(osc/3.,-1.,1.)*32767.);
      frames[i].aux=0;
    }
  }
};
}

