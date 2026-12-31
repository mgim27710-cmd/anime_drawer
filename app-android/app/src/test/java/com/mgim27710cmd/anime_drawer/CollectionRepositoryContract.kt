package com.mgim27710cmd.anime_drawer

import com.mgim27710cmd.anime_drawer.data.*
import com.mgim27710cmd.anime_drawer.domain.*
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test

/** 모든 CollectionRepository 구현이 통과해야 하는 테스트. */
abstract class CollectionRepositoryContract {
    /** 같은 사용자의 카드 저장소와 컬렉션 저장소. */
    abstract suspend fun open(): Pair<CardRepository, CollectionRepository>

    private fun check(test: suspend (CardRepository, CollectionRepository) -> Unit) = runBlocking {
        val (cards, collections) = open()
        test(cards, collections)
    }

    private suspend fun CardRepository.add(vararg titles: String) = titles.map { create(NewCard(it)).id }

    @Test fun `만들면 비어 있고 최근 것이 먼저 나온다`() = check { _, repo ->
        val a = repo.create(" 올해 최고작 ")
        assertEquals("올해 최고작" to emptyList<Int>(), a.name to a.cardIds)
        val b = repo.create("인생 애니")
        assertEquals(listOf(b, a), repo.list())
    }

    @Test fun `담은 순서를 지키고 카드 하나를 여러 컬렉션에 담는다`() = check { cards, repo ->
        val (x, y, z) = cards.add("x", "y", "z")
        val a = repo.create("a").id
        val b = repo.create("b").id
        assertEquals(listOf(z, x, y), repo.setCards(a, listOf(z, x, y)).cardIds)
        repo.setCards(b, listOf(x))
        repo.setCards(a, listOf(y, x))
        assertEquals(listOf(listOf(x), listOf(y, x)), repo.list().map { it.cardIds })
        assertEquals(emptyList<Int>(), repo.setCards(a, emptyList()).cardIds)
    }

    @Test fun `카드를 지우면 컬렉션에서 빠지고, 컬렉션을 지워도 카드는 남는다`() = check { cards, repo ->
        val (x, y) = cards.add("x", "y")
        val id = repo.create("a").id
        repo.setCards(id, listOf(x, y))
        cards.delete(x)
        assertEquals(listOf(y), repo.list().single().cardIds)
        repo.delete(id)
        repo.delete(id)
        assertEquals(0 to 1, repo.list().size to cards.list().size)
    }

    @Test fun `이름을 바꿔도 카드는 그대로다`() = check { cards, repo ->
        val ids = cards.add("x")
        val id = repo.create("a").id
        repo.setCards(id, ids)
        assertEquals(CardCollection(id, "b", ids), repo.rename(id, " b "))
    }

    @Test fun `잘못된 이름, 겹친 카드, 없는 카드, 없는 컬렉션을 거부한다`() = check { cards, repo ->
        val (x) = cards.add("x")
        val id = repo.create("a").id
        fails<CardValidationException> { repo.create("  ") }
        fails<CardValidationException> { repo.rename(id, "가".repeat(51)) }
        fails<CardValidationException> { repo.setCards(id, listOf(x, x)) }
        fails<CardValidationException> { repo.setCards(id, listOf(x, 999_999_999)) }
        fails<CollectionNotFoundException> { repo.setCards(999_999_999, listOf(x)) }
        assertEquals(listOf(CardCollection(id, "a", emptyList())), repo.list())
    }
}

class InMemoryCollectionRepositoryTest : CollectionRepositoryContract() {
    override suspend fun open() = InMemoryCardRepository().let { it to InMemoryCollectionRepository(it) }
}

class HttpCollectionRepositoryTest : CollectionRepositoryContract() {
    override suspend fun open() = TestServer.newUser().let { HttpCardRepository(it) to HttpCollectionRepository(it) }
}
