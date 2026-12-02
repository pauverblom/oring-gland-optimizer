from piston import calc, flags, strict, frange
C=D=98
for B in (1.78,2.0,2.5,2.62,3.0,3.53,4.0,5.0,5.33):
    res=[]
    for A in frange(round(C-2*B-6),97.0,0.1):
        Es=[]
        for E in frange(round(C-2*B-0.5,2), 97.9, 0.05):
            r=calc(A,B,C,D,E,3*B,0.2)
            if flags(r) or strict(r): continue
            F=next(F for F in frange(round(B,1),3*B,0.1) if not flags(calc(A,B,C,D,E,F,0.2)))
            Es.append((E,F))
        if Es: res.append((A,Es))
    if not res: print(f'B={B}: none'); continue
    As=[a for a,_ in res]
    print(f'B={B}: ID {min(As):.1f}-{max(As):.1f}')
    for A,Es in res[::max(1,len(res)//4)]:
        print(f'    ID {A:.1f}: groove E {Es[0][0]:.2f}-{Es[-1][0]:.2f}, min width {min(f for _,f in Es):.1f}')
