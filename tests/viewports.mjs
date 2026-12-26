// Check the mode changes as well as common phones, tablets and desktop windows.
// In particular, short mobile screens switch to landscape at 455 CSS pixels.
export const sizes=process.argv.length>2 ? process.argv.slice(2) : [
  '320x480','320x520','320x555','320x568','330x495','345x540','360x640','375x667','390x844','420x750',
  '454x510','455x320','455x480','455x510','455x554','460x320','480x320','480x480','500x500','539x320','540x320','568x320','600x320','625x420',
  '660x360','765x550','768x1024','799x360','799x500','800x380','800x500','800x560','800x600','810x380','875x500',
  '880x590','960x540','1000x570','1100x675','1200x700','1280x720','1280x800','1440x900','1728x1117'
]
