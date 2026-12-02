import json, random, sys
sys.path.insert(0, sys.argv[1])
from piston import calc
random.seed(1)
out=[]
for _ in range(3000):
    C=round(random.uniform(30,900),2); B=round(random.uniform(0.8,min(12.5,C/8)),2)
    D=round(C-random.uniform(0,0.5),2); E=round(C-2*B*random.uniform(0.7,0.95),2)
    A=round(E*random.uniform(0.9,1.02),2); F=round(B*random.uniform(1.1,3),2); G=round(random.uniform(0,1),2)
    try: r=calc(A,B,C,D,E,F,G)
    except (ZeroDivisionError, TypeError): continue
    out.append(dict(args=[A,B,C,D,E,F,G], r={k:list(v) if isinstance(v,tuple) else v for k,v in r.items()}))
print(json.dumps(out))
