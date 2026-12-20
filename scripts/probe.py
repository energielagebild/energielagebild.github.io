import urllib.request, io, openpyxl
U={"hist":"https://energy.ec.europa.eu/document/download/906e60ca-8b6a-44e7-8589-652854d2fd3f_en?filename=Weekly_Oil_Bulletin_Prices_History_maticni_4web.xlsx",
"cur":"https://energy.ec.europa.eu/document/download/264c2d0f-f161-4ea3-a777-78faae59bea0_en?filename=Weekly%20Oil%20Bulletin%20Weekly%20prices%20with%20Taxes%20-%202026-09-21.xlsx"}
for k,u in U.items():
  try:
    b=urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0"}),timeout=90).read(); print(k,len(b))
    wb=openpyxl.load_workbook(io.BytesIO(b),read_only=True,data_only=True)
    for ws in wb.worksheets[:6]:
      print("== sheet",ws.title)
      for i,row in enumerate(ws.iter_rows(values_only=True)):
        if i<6 or (row and any(str(c).strip() in ("DE","Germany","Deutschland") for c in row if c is not None)):
          print(i,[c for c in row[:12]])
        if i>60: break
  except Exception as e: print(k,"FAIL",e)
