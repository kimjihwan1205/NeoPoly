"""Two reins and the tied tail load. Deliberately relaxed, with a narrow
leather return through the fittings rather than stiff straight segments."""
exec((model_dir/'tools.py').read_text())
for s in (-1,1):
    def trace(data,r=1.04,mat='rope',tint=1):
        tube(mat,[(x*s,u,v) for x,u,v in data],r,7,tint,smooth=4)
    trace([(15.9,114,518),(17,118,548),(17.7,128,584),(18,144,623),
         (21,165,649),(27,185,656),(37,209,654),(54,229,644),(72,249,623),
         (86,262,594),(86,267,557),(80,268,525),(68,267,502),
         (52,265,476),(36,264,453),(15,262,430),(4,261,423)],1.07,'rope',.71)
    trace([(26.7,166,492),(24,179,490),(19,191,482),(15,201,470),
          (12,207,452),(7.8,211,435)],1.01,'darkLeather',1.5)
    trace([(42,613,478),(49,612,512),(51,603,547),(53,590,569),
          (54,574,579),(57,553,578),(62,533,560),(66,516,532),(69,504,494)],1.14)

    # Folded and bound ends where leather bears against the bit.
    strip('darkLeather',[(16*s,115,519),(16.1*s,116,524),(16.3*s,116.5,531)],1.59,.83,X)
    for z in (525,528):
        torus('bronze',V((16.2*s,116.1,z)),X*1.2,Y*1.8,.49,13)
