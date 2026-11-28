"""
The spoken text of the short "A positive test", beat by beat, in Russian and English.
"""
from beats import Beat

TITLE = {"ru": "Положительный анализ", "en": "A positive test"}

BEATS = [
    Beat("b01", ru="Есть тест на редкую болезнь. Он очень точный: из ста больных находит девяносто девять. У человека результат положительный.", en="There is a test for a rare illness. It is very accurate: of a hundred ill people it finds ninety-nine. One person's result comes back positive."),
    Beat("b02", ru="Кажется, что он почти наверняка болен. На самом деле, скорее всего, он здоров.", en="It seems this person is almost surely ill. In fact, the person is most likely healthy."),
    Beat("b03", ru="Чтобы увидеть почему, стоит считать не проценты, а людей.", en="To see why, it helps to count people instead of per cents."),
    Beat("b04", ru="Пусть тест прошли сто тысяч человек. Каждая точка здесь обозначает одного человека.", en="Suppose a hundred thousand people take the test. Each dot here is one person."),
    Beat("b05", ru="Болезнь редкая: болен один из тысячи. На сто тысяч это всего сто человек.", en="The illness is rare: one person in a thousand has it. Among a hundred thousand that is only a hundred people."),
    Beat("b06", ru="Тест находит почти всех: девяносто девять больных из ста получают положительный результат.", en="The test finds nearly all of them: ninety-nine of the hundred ill people get a positive result."),
    Beat("b07", ru="На здоровых тест ошибается редко: ложный положительный результат получают пять человек из ста.", en="On healthy people the test is rarely wrong: five in a hundred get a false positive."),
    Beat("b08", ru="Но здоровых здесь почти сто тысяч. Это в тысячу раз больше, чем больных.", en="But there are almost a hundred thousand healthy people here. That is a thousand times more than the ill."),
    Beat("b09", ru="Поэтому редкая ошибка повторяется тысячи раз. Ложных положительных результатов набирается почти пять тысяч.", en="So the rare mistake repeats thousands of times. The false positives add up to almost five thousand."),
    Beat("b10", ru="Теперь стоит собрать вместе всех, у кого результат положительный: и больных, и здоровых.", en="Now gather everyone with a positive result, the ill and the healthy alike."),
    Beat("b11", ru="Слева больные, их девяносто девять. Справа здоровые с ложным результатом, их почти пять тысяч.", en="On the left are the ill, ninety-nine of them. On the right are the healthy with a false result, almost five thousand."),
    Beat("b12", ru="Человек с положительным результатом может быть любым из этой толпы. А больных в ней меньше двух из ста.", en="The person with a positive result could be anyone in this crowd. And fewer than two in a hundred of them are ill."),
    Beat("b13", ru="Что будет, если болезнь частая? Пусть болен не один из тысячи, а один из десяти.", en="What if the illness is common? Suppose one person in ten has it, not one in a thousand."),
    Beat("b14", ru="Тест тот же самый, но теперь положительный результат верен примерно в двух случаях из трёх.", en="The test is the same, but now a positive result is right about two times out of three."),
    Beat("b15", ru="Тест не изменился. Изменилось только то, сколько больных среди проверенных.", en="The test did not change. What changed is how many of the tested people are ill."),
    Beat("b16", ru="Этот подсчёт называют формулой Байеса: больные с положительным результатом, делённые на всех, у кого он положительный.", en="This count is called Bayes' rule: the ill with a positive result, divided by everyone with a positive result."),
    Beat("b17", ru="Так что тест не обманывает. Здоровых настолько больше, что редкие ошибки на них перевешивают настоящие находки.", en="So the test does not lie. The healthy are so many that the rare mistakes on them outweigh the real finds."),
]
