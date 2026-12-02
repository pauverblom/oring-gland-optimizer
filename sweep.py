from piston import calc, flags, strict, frange
import sys
A, C = 96, 98
def run(D, mode):
    rows=[]
    for B in frange(0.8, 6.0, 0.01):
        ok=[]
        for E in frange(max(80, C-2*B-1), D-0.01, 0.01):
            Fs=[F for F in frange(round(B*1.0,1), round(B*2.0,1), 0.1)
                if not flags(r:=calc(A,B,C,D,E,F,0.2)) and (mode=='page' or not strict(r))]
            if Fs: ok.append((E,Fs[0],Fs[-1]))
        if ok: rows.append((B,ok))
    return rows
for D in (98,):
  for mode in ('page','strict'):
    rows=run(D,mode); print(f'--- piston {D}, mode {mode}: {len(rows)} cross sections feasible')
    for B,ok in rows:
        Es=[e for e,_,_ in ok]; print(f'B={B:.2f}  E {min(Es):.2f}-{max(Es):.2f} ({len(Es)} pts)  F from {min(f for _,f,_ in ok)}')
