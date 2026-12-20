import os, json, urllib.request, urllib.parse, datetime as dt
cid=os.environ.get("NTP_CLIENT_ID",""); cs=os.environ.get("NTP_CLIENT_SECRET","")
print("id set:",bool(cid),len(cid),"secret set:",bool(cs),len(cs))
data=urllib.parse.urlencode({"grant_type":"client_credentials","client_id":cid,"client_secret":cs}).encode()
try:
  r=urllib.request.urlopen(urllib.request.Request("https://identity.netztransparenz.de/users/connect/token",data=data),timeout=30)
  tok=json.load(r)["access_token"]; print("token ok")
except Exception as e:
  print("token FAIL",e, getattr(e,'read',lambda:b'')()[:300]); raise SystemExit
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
