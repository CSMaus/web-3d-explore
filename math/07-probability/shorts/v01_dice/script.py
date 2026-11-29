"""
The spoken text of the short "Why seven comes up most", beat by beat, in Russian and English.
"""
from beats import Beat

TITLE = {"ru": "Почему семёрка выпадает чаще", "en": "Why seven comes up most"}

BEATS = [
    Beat("b01", ru="Игра простая: бросают два кубика и складывают выпавшие числа. Получается сумма от двух до двенадцати. Так сделали пять тысяч раз, и суммы выпадали совсем не поровну: чаще всего семь.", en="The game is simple: two dice are thrown and the two numbers are added. The sum is anywhere from two to twelve. This was done five thousand times, and the sums did not come up equally: seven came up most."),
    Beat("b02", ru="При этом кубики честные, ни одна грань не тяжелее другой. Почему же семёрка выпадает примерно в шесть раз чаще двойки?", en="Yet the dice are fair, and no face is heavier than another. So why does seven come up about six times as often as two?"),
    Beat("b03", ru="Начать стоит с одного кубика. У него шесть граней, и каждая выпадает одинаково часто: ни у одного числа преимущества нет.", en="It helps to start with one die. It has six faces, and each comes up equally often: no number has an advantage."),
    Beat("b04", ru="Если бросить два кубика сразу, каждый падает сам по себе. Первый никак не зависит от того, что выпало на втором.", en="When two dice are thrown together, each lands on its own. The first does not depend on what the second shows."),
    Beat("b05", ru="Поэтому любое число на первом может встретиться с любым числом на втором. Все такие пары удобно записать в таблицу: строка для первого кубика, столбец для второго, в клетке их сумма.", en="So any number on the first can meet any number on the second. All these pairs fit in a grid: a row for the first die, a column for the second, and their sum in the cell."),
    Beat("b06", ru="Клеток тридцать шесть, и ни одна не лучше другой: каждая пара выпадает одинаково часто. Бросок двух кубиков равносилен случайному выбору одной клетки.", en="There are thirty-six cells, and none is better than another: every pair comes up equally often. Throwing two dice is the same as picking one cell at random."),
    Beat("b07", ru="Теперь видно, откуда берётся разница. Сумму два даёт только одна клетка: единица и единица.", en="Now the difference shows. Only one cell gives the sum two: a one and a one."),
    Beat("b08", ru="Сумму три дают уже две клетки: один и два или два и один.", en="Two cells give the sum three: one and two, or two and one."),
    Beat("b09", ru="Четыре, пять, шесть: с каждой следующей суммой клеток на одну больше.", en="Four, five, six: each next sum has one more cell."),
    Beat("b10", ru="А сумму семь даёт целая диагональ, шесть клеток: один и шесть, два и пять, три и четыре, и те же пары наоборот.", en="And a whole diagonal gives the sum seven, six cells: one and six, two and five, three and four, and the same pairs reversed."),
    Beat("b11", ru="После семёрки клеток снова становится меньше. Сумму двенадцать даёт одна: шесть и шесть.", en="After seven the cells get fewer again. Only one gives twelve: six and six."),
    Beat("b12", ru="Если собрать клетки каждой суммы в столбик, получится одиннадцать столбиков: от одной клетки по краям до шести в середине.", en="Stack the cells of each sum into a column, and there are eleven columns: from one cell at the edges to six in the middle."),
    Beat("b13", ru="Вышла горка. И она совпадает с той, что получилась из пяти тысяч настоящих бросков.", en="The result is a hill. And it matches the one that came from five thousand real throws."),
    Beat("b14", ru="Вероятность суммы равна доле её клеток в таблице. У семёрки шесть клеток из тридцати шести, то есть одна шестая.", en="The probability of a sum is the share of the grid its cells take. Seven has six cells out of thirty-six, which is one sixth."),
    Beat("b15", ru="У двойки клетка одна из тридцати шести. Поэтому семёрка и выпадает в шесть раз чаще.", en="Two has one cell out of thirty-six. That is why seven comes up six times as often."),
    Beat("b16", ru="С тремя кубиками рассуждение то же. Только вариантов уже двести шестнадцать, и таблица превращается в куб.", en="With three dice the reasoning is the same. But there are now two hundred and sixteen outcomes, and the grid becomes a cube."),
    Beat("b17", ru="Горка остаётся: средних сумм по-прежнему больше, чем крайних. Она лишь становится глаже.", en="The hill stays: middle sums are still more common than extreme ones. It only gets smoother."),
    Beat("b18", ru="А у десяти кубиков получается колокол. Такая форма появляется всякий раз, когда складывается много случайных чисел.", en="And ten dice give a bell. This shape appears whenever many random numbers are added together."),
    Beat("b19", ru="Так что случай семёрку не выбирает. У неё больше всего способов получиться.", en="So chance does not prefer seven. Seven has the most ways to happen."),
]
