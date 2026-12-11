js = open('script.js','r',encoding='utf-8').read()
old = """if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', initApp);
    if (typeof document !== 'undefined' && (document.readyState === 'interactive' || document.readyState === 'complete')) {
        setTimeout(initApp, 0);
    }
}"""
new = """if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('DOMContentLoaded', initApp);
    if (typeof document !== 'undefined' && (document.readyState === 'interactive' || document.readyState === 'complete')) {
        setTimeout(initApp, 0);
    }
}"""
if old not in js:
    print('NOT FOUND'); raise SystemExit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
