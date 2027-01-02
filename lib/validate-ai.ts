/** Check the fields used directly by the player before persisting AI output. */
export function validWrapContent(value: unknown): boolean {
  if (!value || typeof value !== "object") return false
  const v = value as Record<string, any>
  const strings = (obj: any, keys: string[]) => obj && keys.every(k => typeof obj[k] === "string" && obj[k].length > 0 && obj[k].length <= 2000)
  const list = (a: any, n: number) => Array.isArray(a) && a.length === n && a.every(x => typeof x === "string" && x.length > 0 && x.length <= 200)
  return !!(strings(v.intro,["kicker","sub"]) && list(v.intro.lines,3) &&
    strings(v.dataHighlight,["kicker","label","note"]) &&
    strings(v.highlightCard,["kicker","title","subtitle"]) &&
    typeof v.topListTitle === "string" && list(v.topList,5) &&
    strings(v.statProfile,["name","stat1Label","stat1Value","stat2Label","stat2Value","stat3Label","stat3Value","stat4Label","stat4Value"]) &&
    strings(v.globalFootprint,["title","description1","description2"]) &&
    strings(v.photoRanking,["title"]) && list(v.photoRanking.items,5) &&
    strings(v.blockRanking,["title"]) && list(v.blockRanking.items,5) &&
    strings(v.summaryDashboard,["list1Title","list2Title","list3Title","bottomMetric","bottomMetricLabel"]) &&
    list(v.summaryDashboard.list1,5) && list(v.summaryDashboard.list2,5) && list(v.summaryDashboard.list3,5) &&
    strings(v.finale,["title","tagline","metricValue","metricLabel","topPercent","topPercentLabel"]) &&
    strings(v.personalityCard,["title","description","imagePrompt"]))
}
