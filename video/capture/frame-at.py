import json, sys, bisect
d = json.load(open(sys.argv[1] + "/frames.json")); f = d["frames"]; t0 = d["marks"][0]["t"]
ts = [x["t"] for x in f]
for a in sys.argv[2:]:
    i = max(0, bisect.bisect_right(ts, t0 + float(a)) - 1); print(sys.argv[1] + "/" + f[i]["name"])
