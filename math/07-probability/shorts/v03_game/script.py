"""
The spoken text of the short "A game that pays five to one", beat by beat, in Russian and English.
"""
from beats import Beat

TITLE = {"ru": "Игра, в которой платят впятеро", "en": "A game that pays five to one"}

BEATS = [
    Beat("b01", ru="Игра на кубике. Бросок стоит две монеты. Если выпала шестёрка, игрок получает десять монет.", en="A game with one die. A throw costs two coins. If a six comes up, the player gets ten coins."),
    Beat("b02", ru="Приз впятеро больше ставки, поэтому игра выглядит выгодной.", en="The prize is five times the stake, so the game looks profitable."),
    Beat("b03", ru="Но вот счёт игрока, который сыграл тысячу раундов. Он потерял двести пятьдесят монет.", en="But here is the score of a player after a thousand rounds. The player is down two hundred and fifty coins."),
    Beat("b04", ru="Куда ушли деньги, если приз такой большой?", en="Where did the money go, if the prize is so large?"),
    Beat("b05", ru="Легче всего посмотреть на шесть раундов. Пусть за них каждая грань выпадет ровно один раз: так и бывает в среднем.", en="It is easiest to look at six rounds. Let every face come up exactly once in them, as happens on average."),
    Beat("b06", ru="За шесть бросков заплачено шесть ставок по две монеты, всего двенадцать.", en="Six throws cost six stakes of two coins, twelve coins in all."),
    Beat("b07", ru="Шестёрка выпала один раз из шести, и приз пришёл один раз: десять монет.", en="The six came up once in six throws, so the prize came once: ten coins."),
    Beat("b08", ru="Заплачено двенадцать, получено десять. Двух монет не хватает.", en="Twelve paid, ten received. Two coins are missing."),
    Beat("b09", ru="Две монеты на шесть раундов дают треть монеты за каждый бросок. Столько игрок в среднем теряет каждый раз.", en="Two coins over six rounds is a third of a coin per throw. That is what the player loses each time, on average."),
    Beat("b10", ru="Эту величину называют ожидаемым выигрышем. Здесь он отрицательный: минус треть монеты.", en="This amount is called the expected gain. Here it is negative: minus a third of a coin."),
    Beat("b11", ru="В короткой игре это незаметно. Вот двенадцать игроков после двадцати раундов: двое из них в плюсе.", en="In a short game this does not show. Here are twelve players after twenty rounds: two of them are above zero."),
    Beat("b12", ru="Те же игроки играют дальше. После тысячи раундов в плюсе не осталось никого.", en="The same players keep playing. After a thousand rounds nobody is above zero."),
    Beat("b13", ru="Все линии идут вдоль одной прямой. Она опускается на треть монеты за каждый раунд.", en="All the lines follow one straight line. It drops by a third of a coin every round."),
    Beat("b14", ru="А если поднять приз с десяти монет до двенадцати? Броски остаются теми же.", en="What if the prize goes up from ten coins to twelve? The throws stay the same."),
    Beat("b15", ru="Теперь прямая горизонтальна: ожидаемый выигрыш равен нулю. Одни игроки в плюсе, другие в минусе, и игра честная.", en="Now the straight line is level: the expected gain is zero. Some players are up, others are down, and the game is fair."),
    Beat("b16", ru="С призом в десять монет линии снова уходят вниз. Всю разницу создают две монеты приза.", en="With a prize of ten coins the lines go down again. Two coins of prize make the whole difference."),
    Beat("b17", ru="Поэтому казино не нужно везение. Ему достаточно, чтобы игра шла долго.", en="That is why a casino needs no luck. It only needs the game to go on."),
]
