package com.mgim27710cmd.anime_drawer.data

import com.mgim27710cmd.anime_drawer.domain.*

/** 테스트용 저장소. 카드가 있는지는 카드 저장소에 물어본다. */
class InMemoryCollectionRepository(private val cards: CardReader) : CollectionRepository {
    private val items = linkedMapOf<Int, CardCollection>()
    private var nextId = 1

    override suspend fun list(): List<CardCollection> {
        val alive = aliveCards()
        return items.values.reversed().map { c -> c.copy(cardIds = c.cardIds.filter(alive::contains)) }
    }

    override suspend fun create(name: String) =
        CardCollection(nextId++, checkName(name), emptyList()).also { items[it.id] = it }

    override suspend fun rename(id: Int, name: String) = replace(id) { it.copy(name = checkName(name)) }

    override suspend fun setCards(id: Int, cardIds: List<Int>): CardCollection {
        if (cardIds.toSet().size != cardIds.size) throw CardValidationException("같은 카드를 두 번 담을 수 없어요.")
        if (!aliveCards().containsAll(cardIds)) throw CardValidationException("없는 카드가 섞여 있어요.")
        return replace(id) { it.copy(cardIds = cardIds) }
    }

    override suspend fun delete(id: Int) {
        items.remove(id)
    }

    private suspend fun aliveCards() = cards.list().map(AnimeCard::id).toSet()

    private fun replace(id: Int, change: (CardCollection) -> CardCollection) =
        change(items[id] ?: throw CollectionNotFoundException()).also { items[id] = it }

    private fun checkName(raw: String) = raw.trim().also {
        if (it.length !in 1..CardCollection.MAX_NAME) throw CardValidationException("컬렉션 이름은 1~${CardCollection.MAX_NAME}자로 적어 주세요.")
    }
}
