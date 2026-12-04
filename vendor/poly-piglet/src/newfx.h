#pragma once
void newfx_reset(int slot,int mode);
void newfx_process(int slot,int mode,float time,float tone,float amount,float** in,float** out,int frames);
