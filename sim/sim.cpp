// An island of small neural speakers. Nobody tells them any words or grammar.
//
// Each agent = one autoregressive MLP  P(next sound | scene, position, last 3 sounds)
//            + a phonetic target (a point in mouth-space) for each of its sound categories.
// Each generation, fresh agents (random weights) hear a limited sample of their elders'
// utterances, learn from them, and then become the elders.
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <vector>
#include <string>
#include <map>
#include <array>
#include <algorithm>
#include <omp.h>
using namespace std;

// ---------- sizes
const int F0=8,F1=6,F2=5, NM=F0*F1*F2, NF=F0+F1+F2;
const int NC=12, ZERO=12, END=13, NCS=14;   // consonant-slot symbols: 12 consonants, empty onset, stop talking
const int NV=6, NS=NCS+NV;                  // vowel symbols are NCS..NCS+NV-1
const int SL=10;                            // max 5 (C)V syllables
const int NIN=NF+SL+1+3*(NS+1);
const int H=64;

struct Rng{ unsigned long long s; Rng(unsigned long long x=1){s=x*0x9E3779B97F4A7C15ULL+12345;for(int i=0;i<8;i++)u();}
  inline unsigned long long n(){ s+=0x9E3779B97F4A7C15ULL; unsigned long long z=s; z=(z^(z>>30))*0xBF58476D1CE4E5B9ULL; z=(z^(z>>27))*0x94D049BB133111EBULL; return z^(z>>31);}
  inline float u(){ return (n()>>40)*(1.0f/16777216.0f);}
  inline int i(int k){ return (int)(n()%k);}
  float g(){ float a=u()+1e-9f,b=u(); return sqrtf(-2*logf(a))*cosf(6.2831853f*b);} };

struct Params{ alignas(64) float W1[NIN][H]; float b1[H]; float W2[H][H]; float b2[H]; float W3[NS][H]; float b3[NS]; };
const int NP=sizeof(Params)/4;
struct Utt{ signed char m0; unsigned char len; signed char s[SL]; };   // len counts sounds (even); s holds symbol ids
struct Phon{ float c[NC][4]; float v[NV][2]; };                        // place, openness, voice, nasal / height, backness

struct Cfg{ int gens=100,N=4,D=200,ep=40,K=4,nd=12,bs=16; float lr=3e-3,lam=0.15,temp=1.0,contact=0.06,garble=0,habit=0,ramp=0,
  tok=0.05,inn=0.025,coart=0.004,rep=0.012,split=0.04,zipf=1.0,wd=0; int seed=1; string sites="",out="out"; int matevery=50; } C;

static inline void feats(int m,int pos,const signed char*s,int*f){ // indices of the active inputs
  f[0]=m/(F1*F2); f[1]=F0+(m/F2)%F1; f[2]=F0+F1+m%F2; f[3]=NF+pos;
  for(int k=0;k<3;k++){ int p=pos-1-k; f[4+k]=NF+SL+1+k*(NS+1)+(p>=0? s[p]:NS);} }

struct Agent{ Params p; Phon ph; bool heard[NM]={};
  void init(Rng&r){ float*q=(float*)&p; memset(q,0,sizeof(Params));
    for(int i=0;i<NIN;i++)for(int j=0;j<H;j++)p.W1[i][j]=r.g()*0.35f;
    for(int i=0;i<H;i++)for(int j=0;j<H;j++)p.W2[i][j]=r.g()*sqrtf(2.0f/H);
    for(int i=0;i<NS;i++)for(int j=0;j<H;j++)p.W3[i][j]=r.g()*0.12f; }
  inline void fwd(const int*f,float*h1,float*h2,float*o,int lo,int hi)const{
    alignas(64) float a[H]; for(int j=0;j<H;j++)a[j]=p.b1[j];
    for(int k=0;k<7;k++){const float*w=p.W1[f[k]]; for(int j=0;j<H;j++)a[j]+=w[j];}
    for(int j=0;j<H;j++)h1[j]=a[j]>0?a[j]:0;
    for(int j=0;j<H;j++)a[j]=p.b2[j];
    for(int i=0;i<H;i++) if(h1[i]>0){float x=h1[i];const float*w=p.W2[i]; for(int j=0;j<H;j++)a[j]+=x*w[j];}
    for(int j=0;j<H;j++)h2[j]=a[j]>0?a[j]:0;
    for(int s=lo;s<hi;s++){float t=p.b3[s];const float*w=p.W3[s]; for(int j=0;j<H;j++)t+=w[j]*h2[j]; o[s]=t;} }
  static inline void rng(int pos,int&lo,int&hi){ if(pos%2==0){lo=0;hi=NCS;}else{lo=NCS;hi=NS;} }
  static inline void lsm(float*o,int lo,int hi){ float mx=-1e9;for(int s=lo;s<hi;s++)mx=max(mx,o[s]); float z=0;for(int s=lo;s<hi;s++)z+=expf(o[s]-mx); z=logf(z)+mx; for(int s=lo;s<hi;s++)o[s]-=z; }
  Utt speak(int m,float T,Rng*r)const{ Utt u; u.m0=0;u.len=0; alignas(64) float h1[H],h2[H],o[NS]; int f[7];
    for(int pos=0;pos<SL;pos++){ int lo,hi;rng(pos,lo,hi); feats(m,pos,u.s,f); fwd(f,h1,h2,o,lo,hi);
      if(pos==0)o[END]=-1e9; int b=lo;
      if(!r){ for(int s=lo;s<hi;s++)if(o[s]>o[b])b=s; }
      else { for(int s=lo;s<hi;s++)o[s]/=T; lsm(o,lo,hi); float x=r->u(); for(b=lo;b<hi-1;b++){x-=expf(o[b]); if(x<0)break;} }
      if(b==END){ if(pos==0)b=ZERO; else break; } u.s[pos]=b; u.len=pos+1; }
    return u; }
  float logp(int m,const Utt&u)const{ alignas(64) float h1[H],h2[H],o[NS]; int f[7]; float t=0; int n=u.len<SL?u.len+1:SL;
    for(int pos=0;pos<n;pos++){ int lo,hi;rng(pos,lo,hi); feats(m,pos,u.s,f); fwd(f,h1,h2,o,lo,hi); lsm(o,lo,hi); t+=o[pos<u.len?u.s[pos]:END]; }
    return t; }
};

vector<float> freq; vector<double> cum;
int sampleM(Rng&r){ double x=r.u()*cum.back(); return min<int>(NM-1,lower_bound(cum.begin(),cum.end(),x)-cum.begin()); }
int nearM(int m,Rng&r){ int a=m/(F1*F2),b=(m/F2)%F1,c=m%F2; // a scene that differs in one respect (or is random)
  int k=r.i(4); if(k==0)a=(a+1+r.i(F0-1))%F0; else if(k==1)b=(b+1+r.i(F1-1))%F1; else if(k==2)c=(c+1+r.i(F2-1))%F2; else return (m+1+r.i(NM-1))%NM;
  return (a*F1+b)*F2+c; }
// Say it a few ways in your head; keep the one you would understand best yourself, less an effort cost.
Utt produce(const Agent&A,int m,Rng&r,float habit){ Utt best; best.len=0; float bs=-1e9; int dm[64]; for(int d=0;d<C.nd;d++)dm[d]=nearM(m,r);
  Utt seen[16]; for(int k=0;k<C.K;k++){ Utt u=A.speak(m,C.temp,&r); bool dup=false; for(int q=0;q<k;q++)if(seen[q].len==u.len&&!memcmp(seen[q].s,u.s,u.len))dup=true; seen[k]=u; if(k==0)best=u; if(dup)continue;
    float lm=A.logp(m,u),z=1; for(int d=0;d<C.nd;d++)z+=expf(min(20.f,A.logp(dm[d],u)-lm));
    float sc=-logf(z);
    if(C.garble>0){ Utt x=u; int p=r.i(u.len); x.s[p]= p%2? NCS+r.i(NV): r.i(NC+1); float l2=A.logp(m,x),z2=1; for(int d=0;d<C.nd;d++)z2+=expf(min(20.f,A.logp(dm[d],x)-l2)); sc=(1-C.garble)*sc-C.garble*logf(z2); }
    sc-=C.lam*u.len*0.5f; sc+=habit*lm; if(sc>bs){bs=sc;best=u;} }
  return best; }

const float WC[4]={1.0f,0.8f,0.5f,0.8f};
inline float dc(const float*a,const float*b){float t=0;for(int i=0;i<4;i++){float d=(a[i]-b[i])*WC[i];t+=d*d;}return t;}
inline float dv(const float*a,const float*b){float t=0;for(int i=0;i<2;i++){float d=(a[i]-b[i]);t+=d*d;}return t;}
inline float refl(float x){ if(x<0)x=-x; if(x>1)x=2-x; return min(1.f,max(0.f,x)); }
void tokenC(const Phon&P,int c,int pos,const float*vow,float*x,Rng*r,float k){ memcpy(x,P.c[c],16);
  float pal=vow[0]*(1-vow[1]); x[0]+=k*2*pal*(0.55f-x[0]);
  if(pos>0){ if(x[3]<0.5f)x[1]+=k*(1-x[1]); x[2]+=k*(1-x[2]);} else { x[1]-=k*1.6f*x[1]; x[2]-=k*0.8f*x[2]; }
  if(r)for(int i=0;i<4;i++)x[i]+=C.tok*r->g(); }
void tokenV(const Phon&P,int v,int pos,bool last,float*x,Rng*r,float k){ memcpy(x,P.v[v],8);
  if(last){x[0]+=k*(0.5f-x[0]);x[1]+=k*(0.5f-x[1]);} else x[0]+=k*0.4f*(1-x[0]);
  if(r)for(int i=0;i<2;i++)x[i]+=C.tok*r->g(); }

struct Rule{ int type; int a,b; }; // 1: a->b before a high front vowel, 2: a->b between vowels, 3: a->b word-initially, 0: a->b everywhere (merger)
struct Village{ int found,parent; bool alive=false; float agree=0; vector<Agent> ag; Phon ph; vector<int> useC,useV; };

void train(Agent&A,const vector<pair<int,Utt>>&data,Rng&r){
  static thread_local Params pM,pV,pG; memset(&pM,0,NP*4);memset(&pV,0,NP*4);memset(&pG,0,NP*4);
  Params&g=pG; vector<int> ord(data.size()); for(size_t i=0;i<ord.size();i++)ord[i]=i; int t=0;
  // W1 gradients are sparse; everything else dense
  for(int e=0;e<C.ep;e++){ for(int i=ord.size()-1;i>0;i--)swap(ord[i],ord[r.i(i+1)]);
    for(size_t b=0;b<ord.size();b+=C.bs){ size_t be=min(ord.size(),b+C.bs); memset(&pG,0,NP*4); int cnt=0;
      for(size_t q=b;q<be;q++){ const Utt&u=data[ord[q]].second; int m=data[ord[q]].first; int n=u.len<SL?u.len+1:SL;
        for(int pos=0;pos<n;pos++){ int lo,hi;Agent::rng(pos,lo,hi); int f[7]; feats(m,pos,u.s,f); alignas(64) float h1[H],h2[H],o[NS],d2[H],d1[H]; A.fwd(f,h1,h2,o,lo,hi); A.lsm(o,lo,hi);
          int y=pos<u.len?u.s[pos]:END; memset(d2,0,sizeof d2); cnt++;
          for(int s=lo;s<hi;s++){ float d=expf(o[s])-(s==y); g.b3[s]+=d; float*gw=g.W3[s];const float*w=A.p.W3[s]; for(int j=0;j<H;j++){gw[j]+=d*h2[j]; d2[j]+=d*w[j];} }
          for(int j=0;j<H;j++){ if(h2[j]<=0)d2[j]=0; g.b2[j]+=d2[j]; }
          for(int i=0;i<H;i++){ d1[i]=0; if(h1[i]>0){ float x=h1[i],s=0;float*gw=g.W2[i];const float*w=A.p.W2[i]; for(int j=0;j<H;j++){gw[j]+=x*d2[j]; s+=w[j]*d2[j];} d1[i]=s; } }
          for(int j=0;j<H;j++)g.b1[j]+=d1[j];
          for(int k=0;k<7;k++){float*gw=g.W1[f[k]];for(int j=0;j<H;j++)gw[j]+=d1[j];} } }
      t++; float s=1.0f/(be-b)/4, b1=0.9f,b2=0.99f, c1=1/(1-powf(b1,t)),c2=1/(1-powf(b2,t)); float*P=(float*)&A.p,*m=(float*)&pM,*v=(float*)&pV,*gg=(float*)&pG; float lr=C.lr*(1-0.8f*e/C.ep);
      #pragma omp simd
      for(int i=0;i<NP;i++){ float x=gg[i]*s; m[i]=b1*m[i]+(1-b1)*x; v[i]=b2*v[i]+(1-b2)*x*x; P[i]-=lr*(m[i]*c1/(sqrtf(v[i]*c2)+1e-6f)+C.wd*P[i]); }
    } } }

// pass a heard utterance through the hearer's ears
Utt hear(const Utt&u,const Phon&sp,const Phon&hp,Rng*r,float k,float (*acC)[5],float (*acV)[3]){ Utt h=u; float x[4];
  for(int pos=0;pos<u.len;pos++){ int s=u.s[pos]; if(pos%2==0){ if(s==ZERO)continue; tokenC(sp,s,pos,sp.v[u.s[pos+1]-NCS],x,r,k); int b=0;float bd=1e9;for(int j=0;j<NC;j++){float d=dc(x,hp.c[j]);if(d<bd){bd=d;b=j;}} h.s[pos]=b;
      if(acC){for(int i=0;i<4;i++)acC[b][i]+=x[i];acC[b][4]++;} }
    else { tokenV(sp,s-NCS,pos,pos==u.len-1,x,r,k); int b=0;float bd=1e9;for(int j=0;j<NV;j++){float d=dv(x,hp.v[j]);if(d<bd){bd=d;b=j;}} h.s[pos]=NCS+b; if(acV){for(int i=0;i<2;i++)acV[b][i]+=x[i];acV[b][2]++;} } }
  return h; }

int main(int argc,char**argv){ map<string,string> a; for(int i=1;i+1<argc;i+=2)a[argv[i]+2]=argv[i+1];
  #define O(n,conv) if(a.count(#n))C.n=conv(a[#n].c_str());
  O(gens,atoi)O(N,atoi)O(D,atoi)O(ep,atoi)O(K,atoi)O(nd,atoi)O(bs,atoi)O(lr,atof)O(lam,atof)O(temp,atof)O(contact,atof)O(garble,atof)O(habit,atof)O(ramp,atof)O(tok,atof)O(inn,atof)O(coart,atof)O(rep,atof)O(split,atof)O(zipf,atof)O(wd,atof)O(seed,atoi)O(sites,)O(out,)O(matevery,atoi)
  int nv=8; vector<Village> vs; vector<vector<float>> con;
  if(C.sites!=""){ FILE*f=fopen(C.sites.c_str(),"r"); if(!f||fscanf(f,"%d",&nv)!=1)return 1; vs.resize(nv); con.assign(nv,vector<float>(nv,0));
    for(auto&v:vs)if(fscanf(f,"%d %d",&v.found,&v.parent)!=2)return 1; for(auto&r:con)for(auto&x:r)if(fscanf(f,"%f",&x)!=1)return 1; fclose(f);
  } else { if(a.count("nv"))nv=atoi(a["nv"].c_str()); vs.resize(nv); con.assign(nv,vector<float>(nv,0)); for(auto&v:vs)v.found=0,v.parent=-1; }
  Rng R(C.seed);
  { vector<int> rk(NM); for(int i=0;i<NM;i++)rk[i]=i; Rng q(777); for(int i=NM-1;i>0;i--)swap(rk[i],rk[q.i(i+1)]); freq.resize(NM); cum.resize(NM); double t=0; for(int i=0;i<NM;i++){freq[i]=powf(1.0f/(rk[i]+3),C.zipf);t+=freq[i];cum[i]=t;} for(auto&x:freq)x/=t; FILE*f=fopen((C.out+".freq").c_str(),"w"); for(auto x:freq)fprintf(f,"%.6f\n",x); fclose(f);}
  FILE*fo=fopen((C.out+".bin").c_str(),"wb"),*fe=fopen((C.out+".events").c_str(),"w"),*fm=fopen((C.out+".mat").c_str(),"w"),*fl=fopen((C.out+".log").c_str(),"w");
  // plausible starting sounds
  float pool[][4]={{.02,0,.05,0},{.02,0,.95,0},{.02,0,.95,1},{.38,0,.05,0},{.38,0,.95,0},{.38,0,.95,1},{.82,0,.05,0},{.82,0,.95,0},{.38,.5,.05,0},{.1,.5,.05,0},{.38,.8,.95,0},{.6,.95,.95,0},{.02,.95,.95,0},{.82,.5,.05,0},{.55,.5,.05,0},{.82,0,.95,1}};
  float vpool[NV][2]={{.95,.05},{.55,.1},{.05,.45},{.55,.9},{.95,.95},{.6,.5}};
  double t0=omp_get_wtime();
  for(int g=0;g<=C.gens;g++){
    // founders
    vector<vector<Agent>> nx(nv); vector<Phon> nph(nv); vector<char> act(nv,0);
    vector<vector<Rule>> rules(nv);
    for(int v=0;v<nv;v++){ if(vs[v].alive)act[v]=1; else if(vs[v].found==g){ if(vs[v].parent<0){ // first people: random brains, no language at all
          act[v]=2; vs[v].ag.resize(C.N); Phon P; vector<int> o(16);for(int i=0;i<16;i++)o[i]=i; for(int i=15;i>0;i--)swap(o[i],o[R.i(i+1)]);
          for(int c=0;c<NC;c++)for(int i=0;i<4;i++)P.c[c][i]=refl(pool[o[c]][i]+0.03f*R.g()); for(int c=0;c<NV;c++)for(int i=0;i<2;i++)P.v[c][i]=refl(vpool[c][i]+0.03f*R.g());
          for(auto&A:vs[v].ag){A.init(R);A.ph=P; for(int s=0;s<NS;s++)for(int j=0;j<H;j++)A.p.W3[s][j]*=5; for(int m=0;m<3;m++);} vs[v].ph=P; vs[v].alive=true; nx[v]=vs[v].ag; nph[v]=P; }
        else act[v]=3; } }
    // cohort-wide sound changes for learners born this generation
    for(int v=0;v<nv;v++)if(act[v]==1){ auto&V=vs[v]; int tot=0;for(int x:V.useC)tot+=x; 
      if(tot){ // mergers: two categories that have drifted onto each other become one
        for(int i=0;i<NC;i++)for(int j=0;j<NC;j++)if(i!=j&&V.useC[i]>=V.useC[j]&&V.useC[j]>0&&dc(V.ph.c[i],V.ph.c[j])<0.10f*0.10f){rules[v].push_back({0,j,i});fprintf(fe,"%d %d merge C %d %d\n",g,v,j,i);V.useC[j]=0;}
        for(int i=0;i<NV;i++)for(int j=0;j<NV;j++)if(i!=j&&V.useV[i]>=V.useV[j]&&V.useV[j]>0&&dv(V.ph.v[i],V.ph.v[j])<0.13f*0.13f){rules[v].push_back({0,NCS+j,NCS+i});fprintf(fe,"%d %d merge V %d %d\n",g,v,j,i);V.useV[j]=0;}
        // splits: a spare category is recruited for a contextual variant of a busy one
        int fr=-1;for(int i=0;i<NC;i++)if(V.useC[i]<tot*0.004f)fr=i;
        if(fr>=0&&R.u()<C.split){ int x=R.i(tot),k=0; for(;k<NC-1;k++){x-=V.useC[k];if(x<0)break;} int ty=1+R.i(3); float n[4];memcpy(n,V.ph.c[k],16);
          if(ty==1){ if(fabsf(n[0]-.55f)<0.12f)n[1]=refl(n[1]+0.35f); else n[0]+=0.75f*(.55f-n[0]); if(n[1]<0.3f&&n[3]<0.5f)n[1]+=0.3f; }
          if(ty==2){ if(n[2]<0.5f)n[2]=0.9f; else if(n[3]>0.5f)n[3]=0.1f,n[1]=0.8f; else n[1]=min(1.f,n[1]+0.4f); }
          if(ty==3){ if(n[1]>0.3f)n[1]=max(0.f,n[1]-0.45f); else if(n[2]>0.5f&&n[3]<0.5f)n[2]=0.05f; else n[0]=refl(n[0]+0.4f); }
          float md=1e9;for(int i=0;i<NC;i++)if(i!=fr&&V.useC[i]>0)md=min(md,dc(n,V.ph.c[i])); 
          if(md>0.12f*0.12f){ memcpy(V.ph.c[fr],n,16); rules[v].push_back({ty,k,fr}); fprintf(fe,"%d %d split%d C %d %d\n",g,v,ty,k,fr);} }
        int fv=-1,tv=0;for(int i=0;i<NV;i++){tv+=V.useV[i];if(V.useV[i]<tot*0.004f)fv=i;}
        if(fv>=0&&R.u()<C.split){ int x=R.i(max(1,tv)),k=0; for(;k<NV-1;k++){x-=V.useV[k];if(x<0)break;} int ty=4+R.i(2); float n[2]={V.ph.v[k][0],V.ph.v[k][1]};
          if(ty==4){ n[0]=refl(n[0]+(n[0]>0.5f?-0.4f:0.4f)); } else { n[1]=refl(n[1]+(n[1]>0.5f?-0.45f:0.45f)); }
          float md=1e9;for(int i=0;i<NV;i++)if(i!=fv&&V.useV[i]>0)md=min(md,dv(n,V.ph.v[i]));
          if(md>0.2f*0.2f){ V.ph.v[fv][0]=n[0];V.ph.v[fv][1]=n[1]; rules[v].push_back({ty,NCS+k,NCS+fv}); fprintf(fe,"%d %d split%d V %d %d\n",g,v,ty,k,fv);} } } }
    // learning
    vector<pair<int,int>> jobs; for(int v=0;v<nv;v++)if(act[v]==1||act[v]==3){nx[v].resize(C.N);for(int i=0;i<C.N;i++)jobs.push_back({v,i});}
    unsigned long long gs=R.n();
    vector<vector<int>> uc(nv,vector<int>(NC,0)),uv(nv,vector<int>(NV,0));
    #pragma omp parallel for schedule(dynamic,1)
    for(size_t q=0;q<jobs.size();q++){ int v=jobs[q].first,i=jobs[q].second; Rng r(gs+q*7919+1); int home=act[v]==3?vs[v].parent:v; const Phon&ear=vs[home].ph;
      Agent&A=nx[v][i]; A.init(r); memset(A.heard,0,NM); vector<pair<int,Utt>> data; float acC[NC][5]={},acV[NV][3]={};
      vector<float> w(nv,0); float ws=0; for(int o=0;o<nv;o++)if(vs[o].alive&&o!=home){w[o]=con[v][o];ws+=w[o];}
      float pc=min(0.5f,C.contact*ws);
      for(int d=0;d<C.D;d++){ int src=home; if(r.u()<pc){ float x=r.u()*ws; for(int o=0;o<nv;o++){x-=w[o];if(x<0&&w[o]>0){src=o;break;}} }
        const Agent&T=vs[src].ag[act[v]==3?r.i(2):r.i(C.N)]; int m=sampleM(r); Utt u=produce(T,m,r,C.ramp>0? C.habit*min(1.f,max(0.f,(g-C.ramp)/30.f)) : C.habit*min(1.f,max(0.f,(vs[src].agree-0.5f)/0.25f))); Utt h=hear(u,T.ph,ear,&r,C.coart,acC,acV);
        for(auto&R0:rules[v]){ for(int p=0;p<h.len;p++)if(h.s[p]==R0.a){ bool ok=true; if(R0.type==1){float*vw=(float*)ear.v[h.s[p+1]-NCS]; ok=vw[0]>0.45f&&vw[1]<0.4f;} if(R0.type==2)ok=p>0; if(R0.type==3)ok=p==0; if(R0.type==4)ok=p==h.len-1; if(R0.type==5)ok=p==1; if(ok)h.s[p]=R0.b; } }
        data.push_back({m,h}); A.heard[m]=true; }
      A.ph=ear; for(int c=0;c<NC;c++)for(int k=0;k<4;k++){ float n=acC[c][4]; float mu=(acC[c][k]+20*ear.c[c][k])/(n+20); A.ph.c[c][k]=refl(mu+(k==3?0.5f:1.0f)*C.inn*r.g()); }
      for(int c=0;c<NV;c++)for(int k=0;k<2;k++){ float n=acV[c][2]; float mu=(acV[c][k]+20*ear.v[c][k])/(n+20); A.ph.v[c][k]=refl(mu+C.inn*r.g()); }
      for(auto&R0:rules[v])if(R0.type){ if(R0.b<NCS)memcpy(A.ph.c[R0.b],ear.c[R0.b],16); else memcpy(A.ph.v[R0.b-NCS],ear.v[R0.b-NCS],8); }
      train(A,data,r);
      #pragma omp critical
      for(auto&d:data)for(int p=0;p<d.second.len;p++){int s=d.second.s[p]; if(s<NC)uc[v][s]++; else if(s>=NCS)uv[v][s-NCS]++;}
    }
    for(int v=0;v<nv;v++)if(act[v]==1||act[v]==3){ vs[v].ag=nx[v]; vs[v].alive=true; vs[v].useC=uc[v];vs[v].useV=uv[v];
      memset(&vs[v].ph,0,sizeof(Phon)); float*P=(float*)&vs[v].ph; for(auto&A:vs[v].ag){float*Q=(float*)&A.ph;for(size_t k=0;k<sizeof(Phon)/4;k++)P[k]+=Q[k]/C.N;} 
      { Phon&Q=vs[v].ph; Phon Z=Q; for(int i=0;i<NC;i++)if(uc[v][i])for(int j=0;j<NC;j++)if(i!=j&&uc[v][j]){float d=sqrtf(dc(Q.c[i],Q.c[j]))+1e-4f; if(d<0.35f)for(int k=0;k<4;k++)Z.c[i][k]+=C.rep*(1-d/0.35f)*(Q.c[i][k]-Q.c[j][k])/d;}
        for(int i=0;i<NV;i++)if(uv[v][i])for(int j=0;j<NV;j++)if(i!=j&&uv[v][j]){float d=sqrtf(dv(Q.v[i],Q.v[j]))+1e-4f; if(d<0.45f)for(int k=0;k<2;k++)Z.v[i][k]+=C.rep*(1-d/0.45f)*(Q.v[i][k]-Q.v[j][k])/d;}
        for(int i=0;i<NC;i++)for(int k=0;k<4;k++)Z.c[i][k]=refl(Z.c[i][k]); for(int i=0;i<NV;i++)for(int k=0;k<2;k++)Z.v[i][k]=refl(Z.v[i][k]); Q=Z; }
      for(auto&A:vs[v].ag)A.ph=vs[v].ph; }
    // record the village's commonest way of saying each scene
    vector<vector<Utt>> rec(nv); vector<float> comm(nv,0),agree(nv,0); vector<array<int,2>> wn(nv,{0,0}),wk(nv,{0,0});
    #pragma omp parallel for schedule(dynamic,1)
    for(int v=0;v<nv;v++)if(vs[v].alive){ rec[v].resize(NM); for(int m=0;m<NM;m++){ vector<Utt> us; for(auto&A:vs[v].ag)us.push_back(A.speak(m,1,nullptr)); int b=0,bc=0; for(int i=0;i<C.N;i++){int c=0;for(int j=0;j<C.N;j++)c+=us[i].len==us[j].len&&!memcmp(us[i].s,us[j].s,us[i].len); if(c>bc){bc=c;b=i;}} rec[v][m]=us[b]; for(int i=0;i<C.N;i++){ int c=0,bb=-1,bn=0; for(int j=0;j<C.N;j++)if(j!=i){int n=0;for(int k=0;k<C.N;k++)if(k!=i)n+=us[k].len==us[j].len&&!memcmp(us[k].s,us[j].s,us[j].len); if(n>bn){bn=n;bb=j;}} c=us[i].len==us[bb].len&&!memcmp(us[i].s,us[bb].s,us[i].len); int hd=vs[v].ag[i].heard[m]; wn[v][hd]++; wk[v][hd]+=c; } agree[v]+=float(bc)/C.N/NM; } }
    for(int v=0;v<nv;v++)if(vs[v].alive){ int hd[2]={g,v}; fwrite(hd,4,2,fo); fwrite(&vs[v].ph,sizeof(Phon),1,fo); for(auto&u:rec[v]){ signed char b[SL];memset(b,-1,SL);memcpy(b,u.s,u.len);fwrite(b,1,SL,fo);} }
    // who understands whom: hearer picks the most likely of all 240 scenes
    if(g%C.matevery==0||g==C.gens){ Rng r(5); vector<int> ms; for(int i=0;i<60;i++)ms.push_back((i*97+13)%NM); vector<float> mat(nv*nv,-1);
      #pragma omp parallel for collapse(2) schedule(dynamic,1)
      for(int s=0;s<nv;s++)for(int h=0;h<nv;h++)if(vs[s].alive&&vs[h].alive){ const Agent&B=vs[h].ag[1]; int ok=0; for(int m:ms){ Utt u=hear(rec[s][m],vs[s].ph,vs[h].ph,nullptr,0,nullptr,nullptr); float bl=-1e9;int b=0; for(int q=0;q<NM;q++){float l=B.logp(q,u);if(l>bl){bl=l;b=q;}} ok+=b==m;} mat[s*nv+h]=ok/60.0f; }
      fprintf(fm,"%d",g); for(auto x:mat)fprintf(fm," %.3f",x); fprintf(fm,"\n"); fflush(fm); for(int v=0;v<nv;v++)comm[v]=mat[v*nv+v]; }
    for(int v=0;v<nv;v++)if(vs[v].alive)vs[v].agree=agree[v],fprintf(fl,"%d %d %d %d %d %d %.3f\n",g,v,wk[v][0],wn[v][0],wk[v][1],wn[v][1],agree[v]);
    if(g%10==0||g==C.gens){ printf("g%4d %6.0fs",g,omp_get_wtime()-t0); for(int v=0;v<min(nv,8);v++)if(vs[v].alive){ vector<string> z; float L=0; for(auto&u:rec[v]){z.push_back(string((char*)u.s,u.len));L+=u.len/2.0/NM;} sort(z.begin(),z.end()); int un=unique(z.begin(),z.end())-z.begin(); printf(" |%3d %.2f %.1f %.2f",un,agree[v],L,comm[v]); } printf("\n"); fflush(stdout); fflush(fo); fflush(fe); }
  }
  fclose(fo);fclose(fe);fclose(fm);fclose(fl); }
