js=open('script.js','r',encoding='utf-8').read()
# show from processPieceMovement to end of movement section
idx = js.find('function processPieceMovement(tarR, tarC)')
print(js[idx:idx+900])
