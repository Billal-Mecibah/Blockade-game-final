js=open('script.js','r',encoding='utf-8').read()
def show(start,end):
    print(js[start:end])
# show movement + wall
show(17500, 20680)
