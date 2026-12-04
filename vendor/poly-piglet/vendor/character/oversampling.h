#pragma once
// Adapted from pinned JUCE juce_Oversampling.cpp and juce_FilterDesign.cpp.
// 2x maximum-quality polyphase IIR, exactly the ChowCentaur constructor settings.
// Only containers/AudioBlock plumbing are replaced. No latency compensation,
// matching useIntegerLatency=false in the original plugin.
namespace juce::dsp {
template<class T> class Oversampling {
 AudioBuffer<T> buffer;
 std::vector<T> up,down;
 std::vector<T> zu[2],zd[2];
 T delay[2]{};
 static std::vector<T> design(T width,T db){
  constexpr double pi=3.14159265358979323846;
  double wt=2*pi*width,ds=std::pow(T(10),db/T(20));
  auto k=std::pow(std::tan((pi-wt)/4),2.);
  auto kp=std::sqrt(1-k*k),e=(1-std::sqrt(kp))/(1+std::sqrt(kp))*.5;
  auto q=e+2*std::pow(e,5.)+15*std::pow(e,9.)+150*std::pow(e,13.);
  auto k1=ds*ds/(1-ds*ds);
  int n=int(std::ceil(std::log(k1*k1/16)/std::log(q)));
  if(n%2==0)++n;if(n==1)n=3;
  std::vector<T> ai;
  for(int i=1;i<=(n-1)/2;i++){
   double num=0,delta=1;int m=0;
   while(std::abs(delta)>1e-100){delta=std::pow(-1,m)*std::pow(q,m*(m+1))*std::sin((2*m+1)*pi*i/double(n));num+=delta;m++;}
   num*=2*std::pow(q,.25);
   double den=0;delta=1;m=1;
   while(std::abs(delta)>1e-100){delta=std::pow(-1,m)*std::pow(q,m*m)*std::cos(m*2*pi*i/double(n));den+=delta;++m;}
   den=1+2*den;
   auto wi=num/den,api=std::sqrt((1-wi*wi*k)*(1-wi*wi/k))/(1+wi*wi);
   ai.push_back(T((1-api)/(1+api)));
  }
  std::vector<T> ordered;
  for(size_t i=0;i<ai.size();i+=2)ordered.push_back(ai[i]);
  for(size_t i=1;i<ai.size();i+=2)ordered.push_back(ai[i]);
  return ordered;
 }
 static T cascade(T x,const std::vector<T>& co,std::vector<T>& z,int begin,int end){
  for(int k=begin;k<end;k++){T y=co[k]*x+z[k];z[k]=x-co[k]*y;x=y;}return x;
 }
public:
 enum FilterType{filterHalfBandPolyphaseIIR};
 Oversampling(int,int,FilterType):up(design(T(.05f),T(-90))),down(design(T(.06f),T(-75))){}
 int getOversamplingFactor()const{return 2;}
 void initProcessing(int n){
  buffer.setSize(2,2*n);buffer.clear();
  for(int c=0;c<2;c++){zu[c].assign(up.size(),0);zd[c].assign(down.size(),0);delay[c]=0;}
 }
 AudioBlock<T> processSamplesUp(const AudioBlock<T>& input){
  int split=int(up.size()-up.size()/2);
  for(int c=0;c<2;c++)for(int i=0;i<input.getNumSamples();i++){
   auto x=input.getChannelPointer(c)[i];auto* o=buffer.getWritePointer(c);
   o[2*i]=cascade(x,up,zu[c],0,split);o[2*i+1]=cascade(x,up,zu[c],split,int(up.size()));
  }
  return AudioBlock<T>(buffer);
 }
 void processSamplesDown(AudioBlock<T>& output){
  int split=int(down.size()-down.size()/2);
  for(int c=0;c<2;c++)for(int i=0;i<output.getNumSamples();i++){
   auto* in=buffer.getReadPointer(c);
   auto direct=cascade(in[2*i],down,zd[c],0,split);
   auto delayed=cascade(in[2*i+1],down,zd[c],split,int(down.size()));
   output.getChannelPointer(c)[i]=(delay[c]+direct)*T(.5);delay[c]=delayed;
  }
 }
};
}
