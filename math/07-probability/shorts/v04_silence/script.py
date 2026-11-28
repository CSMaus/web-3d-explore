"""
The spoken text of the short "A minute of silence", beat by beat, in Russian and English.
"""
from beats import Beat

TITLE = {"ru": "Минута тишины", "en": "A minute of silence"}

BEATS = [
    Beat("b01", ru="В колл-центр звонят в среднем три раза в минуту. Звонки приходят случайно: то подряд, то с паузой.", en="A call centre gets three calls a minute on average. The calls come at random: sometimes in a row, sometimes after a gap."),
    Beat("b02", ru="Поэтому иногда выпадает целая минута без единого звонка.", en="So now and then a whole minute passes without a single call."),
    Beat("b03", ru="Как часто такое бывает? Это можно сосчитать, если рассмотреть одну минуту подробно.", en="How often does that happen? It can be counted by looking closely at one minute."),
    Beat("b04", ru="Минуту стоит разрезать на шесть кусков по десять секунд.", en="Cut the minute into six pieces of ten seconds each."),
    Beat("b05", ru="В каждом куске звонок либо есть, либо нет. Три звонка на шесть кусков: шансы для куска равны, один из двух.", en="In each piece a call either comes or does not. Three calls over six pieces: for one piece the chance is one in two."),
    Beat("b06", ru="Тишина значит, что звонка нет шесть раз подряд. Шанс этого равен половине, умноженной на себя шесть раз: меньше двух сотых.", en="Silence means no call six times in a row. The chance is one half multiplied by itself six times: under two hundredths."),
    Beat("b07", ru="Но в один кусок могут попасть два звонка, и счёт выходит грубым. Куски надо сделать мельче: шестьдесят, по одной секунде. Шанс тишины вырос до четырёх с половиной сотых.", en="But two calls can fall into one piece, so the count is rough. The pieces must be smaller: sixty, one second each. The chance of silence rises to four and a half hundredths."),
    Beat("b08", ru="Шестьсот кусков. Шанс почти пять сотых.", en="Six hundred pieces. The chance is almost five hundredths."),
    Beat("b09", ru="Шесть тысяч кусков. Число почти не сдвинулось.", en="Six thousand pieces. The number has barely moved."),
    Beat("b10", ru="Дальше резать бесполезно: шанс тишины остановился около пяти сотых.", en="Cutting further changes nothing: the chance of silence has settled near five hundredths."),
    Beat("b11", ru="Пять сотых означают одну минуту из двадцати. На этой ленте из двадцати минут такая есть.", en="Five hundredths means one minute in twenty. This strip of twenty minutes has one."),
    Beat("b12", ru="Откуда берётся именно это число?", en="Where does this particular number come from?"),
    Beat("b13", ru="Легче увидеть на другом примере: пусть звонок в среднем один в минуту. Минута режется так же, всё мельче и мельче.", en="It is easier to see with another case: one call a minute on average. The minute is cut the same way, finer and finer."),
    Beat("b14", ru="Шанс тишины останавливается около тридцати семи сотых. Это единица, делённая на число e, которое равно примерно двум и семи десятым.", en="The chance of silence settles near thirty-seven hundredths. That is one divided by the number e, which is about two point seven."),
    Beat("b15", ru="При трёх звонках в минуту делить на e приходится три раза подряд. Это записывают как e в минус третьей степени.", en="With three calls a minute, the division by e happens three times in a row. This is written as e to the power of minus three."),
    Beat("b16", ru="Тем же способом считают любые редкие случайные события: опечатки на странице, аварии за день, распад атомов.", en="Any rare random events are counted the same way: misprints on a page, accidents in a day, atoms decaying."),
    Beat("b17", ru="Число e сюда никто не вводил. Оно появилось само, когда минуту разрезали на всё более мелкие куски.", en="Nobody put the number e in. It appeared by itself when the minute was cut into smaller and smaller pieces."),
]
