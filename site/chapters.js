// Each chapter starts on the first frame of the corresponding live interaction.
export const chapters=[
  [0,'graph','柳州螺蛳粉','旋转粉食图谱','旋轉粉食圖譜','Orbit the atlas'],
  [114,'inspect','柳州螺蛳粉','挑一筷柳州螺蛳粉','挑一筷柳州螺螄粉','Lift a bite of Luosifen'],
  [341,'vessel','柳州螺蛳粉','柳州的浅弧铁盆','柳州的淺弧鐵盆','Liuzhou’s steel basin'],
  [531,'bowls','柳州螺蛳粉','在碗谱里找柳州','在碗譜裡找柳州','Find Liuzhou in the gallery'],
  [643,'vessel','长安滤粉','融安滤粉配清汤','融安濾粉配清湯','Rong’an and the side soup'],
  [735,'food','融水刮盆粉','融水刮盆粉的米皮','融水刮盆粉的米皮','Rice sheets in Rongshui'],
  [813,'vessel','南宁老友粉','南宁老友粉的红绿碗沿','南寧老友粉的紅綠碗沿','Nanning’s red and green rim'],
  [1084,'vessel','桂林米粉','桂林钢碗与三语切换','桂林鋼碗與三語切換','Guilin and the three languages']
]
export const copy={
  'zh-CN':['中国粉食图谱','进入图谱','一碗粉的广西之旅','沿着一根米粉，从柳州的铁盆看到桂林的钢碗。','原创配乐《柳江早市》','章节','在图谱里看这一碗','视频录自三维图谱，只有配乐，没有旁白。','语言','打开碗谱','分享到 X'],
  'zh-TW':['中國粉食圖譜','進入圖譜','一碗粉的廣西之旅','沿著一根米粉，從柳州的鐵盆看到桂林的鋼碗。','原創配樂《柳江早市》','章節','在圖譜裡看這一碗','影片錄自三維圖譜，只有配樂，沒有旁白。','語言','開啟碗譜','分享到 X'],
  en:['Fen Atlas','Open atlas','A taste of Guangxi','Follow the rice noodles from a wide steel basin in Liuzhou to a rolled-rim bowl in Guilin.','Music · Morning on the Liu River','Chapters','Explore this bowl','Recorded in the 3D atlas. Original instrumental score, no narration.','Language','Open the gallery','Share on X']
}
export const chapterName=(lang,index)=>chapters[index][3+Object.keys(copy).indexOf(lang)]
