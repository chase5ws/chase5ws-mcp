import json,glob,sys,random
from collections import Counter,defaultdict
R=defaultdict(dict);K=defaultdict(Counter);L=defaultdict(list);T=defaultdict(list)
for f in glob.glob(sys.argv[1]+'/claude/human-*.json'):
    x=json.load(open(f));R[x['version']].setdefault(x['id'],[]).append(x['score']);K[x['version']].update([s for s in x['skills'] if s!='chase'] or ['-']);L[x['version']].append(len(x['text'])+len(x.get('made') or ''));T[x['version']].append(x['seconds'])
m=lambda a:sum(a)/len(a)
for v in sorted(R): print('v',v,'tasks',len(R[v]),'score',round(10*m([m(s) for s in R[v].values()]),2),'chars',round(m(L[v])),'sec',round(m(T[v])),dict(K[v].most_common(9)))
vs=sorted(R);n=vs[-1]
for o in vs[:-1]:
    d=[m(R[n][i])-m(R[o][i]) for i in R[n] if i in R[o]];b=sorted(m(random.choices(d,k=len(d))) for _ in range(4000));print(f'v{n}-v{o}: {10*m(d):+.2f} [{10*b[100]:+.2f}, {10*b[3899]:+.2f}]')
