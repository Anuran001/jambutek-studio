#pragma once
struct HighPass {
 float b[3]{},a[3]{},z[2]{};
 void prepare(float f,bool second){
  float k=std::tan(3.14159265358979323846f*f/sr);
  if(second){float norm=1/(1+1.41421356237f*k+k*k);
   b[0]=norm;b[1]=-2*norm;b[2]=norm;
   a[1]=2*(k*k-1)*norm;a[2]=(1-1.41421356237f*k+k*k)*norm;
  }else{b[0]=1/(1+k);b[1]=-b[0];b[2]=0;a[1]=(k-1)/(k+1);a[2]=0;}
  z[0]=z[1]=0;
 }
 float process(float x){float y=b[0]*x+z[0];z[0]=b[1]*x-a[1]*y+z[1];z[1]=b[2]*x-a[2]*y;return y;}
};
