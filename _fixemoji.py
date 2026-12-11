html=open('index.html','r',encoding='utf-8').read()
repls = [
    ('<span class="rule-icon">🎯</span>', '<span class="rule-icon rule-icon--badge">1</span>'),
    ('<span class="rule-icon">👣</span>', '<span class="rule-icon rule-icon--badge">2</span>'),
    ('<span class="rule-icon">🧱</span>', '<span class="rule-icon rule-icon--badge">3</span>'),
    ('<span class="rule-icon">⏱️</span>', '<span class="rule-icon rule-icon--badge">4</span>'),
    ('<span class="rule-icon">🏆</span>', '<span class="rule-icon rule-icon--badge">5</span>'),
]
for a,b in repls:
    assert a in html, a
    html=html.replace(a,b)
open('index.html','w',encoding='utf-8').write(html)
print('ok')
