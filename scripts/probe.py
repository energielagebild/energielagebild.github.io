import os, json, urllib.request, urllib.parse, datetime as dt
cid=os.environ.get("NTP_CLIENT_ID","").strip(); cs=os.environ.get("NTP_CLIENT_SECRET","").strip()
print("id prefix:",cid[:7],"secret prefix:",cs[:4])
print("id set:",bool(cid),len(cid),"secret set:",bool(cs),len(cs))
data=urllib.parse.urlencode({"grant_type":"client_credentials","client_id":cid,"client_secret":cs}).encode()
import base64
tok=None
for mode in ("body","basic","swap"):
  c1,c2=(cs,cid) if mode=="swap" else (cid,cs)
  d=urllib.parse.urlencode({"grant_type":"client_credentials","client_id":c1,"client_secret":c2}).encode()
  h={}
  if mode=="basic":
    d=b"grant_type=client_credentials"; h={"Authorization":"Basic "+base64.b64encode((cid+":"+cs).encode()).decode(),"Content-Type":"application/x-www-form-urlencoded"}
  try:
    r=urllib.request.urlopen(urllib.request.Request("https://identity.netztransparenz.de/users/connect/token",data=d,headers=h),timeout=30)
    tok=json.load(r)["access_token"]; print("token ok",mode); break
  except Exception as e:
    print("token FAIL",mode,e, getattr(e,'read',lambda:b'')()[:200])
if not tok: raise SystemExit
H={"Authorization":"Bearer "+tok}
now=dt.datetime.utcnow().replace(minute=0,second=0,microsecond=0)
a=(now-dt.timedelta(days=1)).strftime("%Y-%m-%dT%H:%M:%S"); b=now.strftime("%Y-%m-%dT%H:%M:%S")
B="https://ds.netztransparenz.de/api/v1/data/"
for p in ["health","IdAep/%s/%s"%(a,b),"Spotmarktpreise/%s/%s"%(a,b),"NrvSaldo/reBAP/Betrieblich/%s/%s"%(a,b),"NrvSaldo/reBAP/Qualitaetsgesichert/%s/%s"%(a,b),"NrvSaldo/NRVSaldo/Betrieblich/%s/%s"%(a,b),"NrvSaldo/AktivierteSRL/Betrieblich/%s/%s"%(a,b),"marktpraemie/01/2026/12/2026"]:
  try:
    t=urllib.request.urlopen(urllib.request.Request(B+p,headers=H),timeout=60).read().decode("utf-8","replace")
    L=t.strip().splitlines(); print("OK",p,len(L)); print("\n".join(L[:3])); print("...",L[-1] if L else "")
  except Exception as e:
    print("FAIL",p,e)
