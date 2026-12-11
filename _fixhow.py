html=open('index.html','r',encoding='utf-8').read()
orig=open('_howto_block.txt','r',encoding='utf-8').read()
start = html.find('    <!-- ===================================================================\n         HOW TO PLAY SCREEN')
end = html.find('    <!-- ABOUT US SCREEN (simplified) -->')
if start == -1 or end == -1:
    print('NOT FOUND', start, end)
    raise SystemExit(1)
clean = orig
clean = clean.replace('<span class="rule-icon">🎯</span>', '<span class="rule-icon rule-icon--badge">1</span>')
clean = clean.replace('<span class="rule-icon">👣</span>', '<span class="rule-icon rule-icon--badge">2</span>')
clean = clean.replace('<span class="rule-icon">🧱</span>', '<span class="rule-icon rule-icon--badge">3</span>')
clean = clean.replace('<span class="rule-icon">⏱️</span>', '<span class="rule-icon rule-icon--badge">4</span>')
clean = clean.replace('<span class="rule-icon">🏆</span>', '<span class="rule-icon rule-icon--badge">5</span>')
# remove variation selectors and any remaining high emoji
out=[] 
for ch in clean:
    cp=ord(ch)
    if cp==0xFE0F: 
        continue
    if cp>=0x1F000:
        continue
    out.append(ch)
clean=''.join(out)
new = html[:start] + clean + '\n' + html[end:]
open('index.html','w',encoding='utf-8').write(new)
print('ok')
