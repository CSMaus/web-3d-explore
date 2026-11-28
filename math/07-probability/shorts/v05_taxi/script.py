"""
The spoken text of the short "A wait with no memory", beat by beat, in Russian and English.
"""
from beats import Beat

TITLE = {"ru": "Ожидание без памяти", "en": "A wait with no memory"}

BEATS = [
    Beat("b01", ru="Человек ловит такси на улице. Свободные машины проезжают случайно, в среднем одна за десять минут. Он стоит уже десять минут.", en="A person is hailing a taxi in the street. Free taxis pass at random, one every ten minutes on average. The person has stood there for ten minutes."),
    Beat("b02", ru="Кажется, что такси вот-вот появится. Но ждать ему в среднем ещё десять минут, столько же, сколько в самом начале.", en="It seems a taxi must be about to come. But the wait ahead is ten more minutes on average, the same as at the very start."),
    Beat("b03", ru="Это похоже на ошибку, поэтому стоит проверить на большом числе ожиданий.", en="This sounds like a mistake, so it is worth checking on a large number of waits."),
    Beat("b04", ru="Вот десять тысяч таких ожиданий. Каждая отметка показывает, сколько минут кто-то ждал машину.", en="Here are ten thousand such waits. Each mark shows how many minutes someone waited for a taxi."),
    Beat("b05", ru="Отметки можно разложить по корзинам шириной пять минут и посмотреть, сколько попало в каждую.", en="The marks can be sorted into bins five minutes wide, to see how many fall into each."),
    Beat("b06", ru="Чем уже корзины, тем точнее видна форма: коротких ожиданий много, длинных мало.", en="The narrower the bins, the clearer the shape: short waits are many, long waits are few."),
    Beat("b07", ru="Когда корзины становятся совсем узкими, столбики сливаются в плавную кривую.", en="When the bins become very narrow, the bars merge into a smooth curve."),
    Beat("b08", ru="По такой кривой вероятность читается как площадь: доля площади над отрезком равна доле ожиданий в нём.", en="On such a curve probability is read as area: the share of area over a stretch equals the share of waits in it."),
    Beat("b09", ru="Например, дольше двадцати минут ждёт примерно каждый седьмой.", en="For example, about one person in seven waits longer than twenty minutes."),
    Beat("b10", ru="Теперь стоит оставить только тех, кто уже прождал десять минут и всё ещё ждёт. Их чуть больше трети.", en="Now keep only those who have already waited ten minutes and are still waiting. They are a little over a third."),
    Beat("b11", ru="Для них отсчёт начинается заново, поэтому их часть кривой сдвигается к нулю.", en="For them the count starts again, so their part of the curve slides back to zero."),
    Beat("b12", ru="Если растянуть её до прежней высоты, она в точности ложится на первую кривую.", en="Stretched back to the earlier height, it lies exactly on the first curve."),
    Beat("b13", ru="Значит, у тех, кто уже ждал, впереди то же самое, что у новичков: в среднем ещё десять минут. Прошлое ожидание ничего не изменило.", en="So those who have waited face the same as newcomers: ten more minutes on average. The time already waited changed nothing."),
    Beat("b14", ru="Для сравнения автобус. Он ходит по расписанию, раз в двадцать минут.", en="Compare a bus. It runs on a timetable, once every twenty minutes."),
    Beat("b15", ru="Если автобуса нет уже десять минут, ждать осталось не больше десяти. Каждая минута приближает его.", en="If no bus has come for ten minutes, at most ten are left. Every minute brings it closer."),
    Beat("b16", ru="У расписания есть память: оно помнит, когда был прошлый автобус. У случайных машин памяти нет.", en="A timetable has a memory: it remembers when the last bus came. Random taxis have none."),
    Beat("b17", ru="Свободное такси не знает, сколько его уже ждут. Поэтому после десяти минут ожидания впереди те же десять.", en="A free taxi does not know how long anyone has waited. So after ten minutes of waiting, the same ten lie ahead."),
]
