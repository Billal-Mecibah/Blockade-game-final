html=open('index.html','r',encoding='utf-8').read()
emojis=[]
for i,ch in enumerate(html):
    cp=ord(ch)
    if cp >= 0x1F000 or cp in range(0x2600,0x27C0) or cp in range(0x2300,0x2400):
        start=max(0,i-60); end=min(len(html),i+60)
        ctx=html[start:end].replace('\n',' ')
        emojis.append((i,hex(cp), ctx))
seen=set()
for i,cp,ctx in emojis:
    k=(cp, ctx[:40])
    if k in seen: continue
    seen.add(k)
    # ascii-safe print
    safe=''.join(c if ord(c)<128 else '?' for c in ctx)
    print(cp, safe)
print('TOTAL',len(emojis))
