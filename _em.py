html=open('index.html','r',encoding='utf-8').read()
emojis=[]
for i,ch in enumerate(html):
    cp=ord(ch)
    if cp > 0x2600 and cp not in (0x26A1,): # rough
        # skip box drawing / common symbols? keep simple
        if cp >= 0x1F000 or cp in range(0x2600,0x27C0) or cp in range(0xFE00,0xFE10) or cp in range(0x2300,0x2400):
            start=max(0,i-40); end=min(len(html),i+40)
            emojis.append((hex(cp), html[start:end].replace('\n',' ')))
seen=set()
for cp,ctx in emojis:
    k=ctx[:60]
    if k in seen: continue
    seen.add(k)
    print(cp, repr(ctx[:90]))
print('TOTAL',len(emojis))
