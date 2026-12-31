package com.mgim27710cmd.anime_drawer.domain

/** 화면에 [message] 를 그대로 보여 줄 수 있는 오류. 그 밖의 예외는 프로그램 버그로 본다. */
open class AppException(override val message: String) : Exception(message)

class CardValidationException(message: String) : AppException(message)
class CardNotFoundException : AppException("카드를 찾을 수 없어요.")
class DuplicateCardException(val existingId: Int) : AppException("이미 서랍에 있는 작품이에요.")
class NetworkException(server: String) : AppException("서버에 연결할 수 없어요. 서버가 켜져 있는지 확인해 주세요. ($server)")
