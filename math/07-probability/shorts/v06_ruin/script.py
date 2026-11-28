"""
The spoken text of the short "An almost fair coin", beat by beat, in Russian and English.
"""
from beats import Beat

TITLE = {"ru": "Почти честная монета", "en": "An almost fair coin"}

BEATS = [
    Beat("b01", ru="У игрока десять монет. Он играет, пока не наберёт двадцать или не проиграет всё.", en="A player has ten coins. The player keeps going until the coins reach twenty or run out."),
    Beat("b02", ru="Каждый раз он ставит одну монету на бросок. Игра почти честная: он выигрывает в сорока девяти бросках из ста.", en="Each time one coin is bet on a toss. The game is almost fair: the player wins forty-nine tosses in a hundred."),
    Beat("b03", ru="Кажется, что шансы удвоить деньги почти равны. Но до цели он доходит только в сорока играх из ста.", en="The chances of doubling the money seem almost even. But the player reaches the goal in only forty games out of a hundred."),
    Beat("b04", ru="Как один процент превращается в такую разницу?", en="How does one per cent turn into such a gap?"),
    Beat("b05", ru="Игра устроена так: выигранный бросок добавляет монету, проигранный отнимает. Счёт идёт то вверх, то вниз.", en="The game works like this: a won toss adds a coin, a lost toss takes one away. The score goes up and down."),
    Beat("b06", ru="Игра кончается, когда линия упирается в одну из стен: двадцать монет сверху или ноль снизу.", en="The game ends when the line hits one of the walls: twenty coins above or zero below."),
    Beat("b07", ru="Сначала честная монета, пятьдесят на пятьдесят. Игрок стартует ровно посередине между стенами.", en="First a fair coin, fifty to fifty. The player starts exactly halfway between the walls."),
    Beat("b08", ru="До обеих стен одинаково далеко, и ни одно направление не выгоднее. Поэтому шансы дойти до цели равны одному из двух.", en="Both walls are equally far, and neither direction is favoured. So the chance of reaching the goal is one in two."),
    Beat("b09", ru="Вот сто таких игр. До цели дошла ровно половина.", en="Here are a hundred such games. Exactly half reached the goal."),
    Beat("b10", ru="Теперь монета чуть нечестная: сорок девять бросков из ста выигрышные, пятьдесят один проигрышный.", en="Now the coin is slightly unfair: forty-nine tosses in a hundred win, fifty-one lose."),
    Beat("b11", ru="Один бросок почти ничего не меняет. Но игра длится долго: в среднем около ста бросков.", en="One toss changes almost nothing. But the game is long: about a hundred tosses on average."),
    Beat("b12", ru="И каждый бросок в среднем сдвигает счёт чуть вниз. За сто бросков набегает две монеты.", en="And every toss moves the score slightly down on average. Over a hundred tosses that adds up to two coins."),
    Beat("b13", ru="Те же сто игр с такой монетой. До цели дошли уже только сорок.", en="The same hundred games with this coin. Only forty reached the goal."),
    Beat("b14", ru="А если не тянуть игру? Пусть игрок ставит все десять монет на один бросок.", en="What if the game is not drawn out? Let the player bet all ten coins on one toss."),
    Beat("b15", ru="Тогда всё решает один бросок, и шанс удвоить деньги равен сорока девяти из ста.", en="Then one toss decides everything, and the chance of doubling the money is forty-nine in a hundred."),
    Beat("b16", ru="Сорок девять против сорока. В невыгодной игре одна большая ставка лучше множества мелких.", en="Forty-nine against forty. In an unfavourable game one large bet is better than many small ones."),
    Beat("b17", ru="Чем дольше идёт игра, тем больше бросков, и маленький перекос успевает накопиться.", en="The longer the game runs, the more tosses there are, and a small tilt has time to add up."),
]
