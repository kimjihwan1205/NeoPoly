"""The drafting frame is lateral distance, then column and row of the
side elevation. Rotate into the studio's right / forward / up frame."""
for points,_,grains,_ in parts.values():
    points[:]=[(x,480-u,729-v) for x,u,v in points]
    grains[:]=[(x,-u,-v) for x,u,v in grains]
