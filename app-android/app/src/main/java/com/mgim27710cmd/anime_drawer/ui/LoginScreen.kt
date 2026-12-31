package com.mgim27710cmd.anime_drawer.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.mgim27710cmd.anime_drawer.domain.ServerAddress

/** 로그인과 가입을 한 화면에서 바꿔 쓴다. [server] 는 개발용 앱에서만 넘어온다. */
@Composable
fun LoginScreen(vm: LoginViewModel, server: ServerAddress?) {
    val s by vm.state.collectAsStateWithLifecycle()
    Scaffold { insets ->
        Column(
            Modifier
                .fillMaxSize()
                .padding(insets)
                .consumeWindowInsets(insets)
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text("애니 서랍", Modifier.padding(top = 32.dp), fontSize = 28.sp, fontWeight = FontWeight.ExtraBold)
            Text(if (s.signUp) "새 계정 만들기" else "내 서랍 열기", color = MaterialTheme.colorScheme.onSurfaceVariant)

            OutlinedTextField(
                s.email, vm::setEmail, Modifier.fillMaxWidth(),
                label = { Text("이메일") }, singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
            )
            OutlinedTextField(
                s.password, vm::setPassword, Modifier.fillMaxWidth(),
                label = { Text(if (s.signUp) "비밀번호 (8자 이상)" else "비밀번호") }, singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions { vm.submit() },
            )
            s.error?.let { ErrorText(it, Modifier.fillMaxWidth()) }

            Button(vm::submit, Modifier.fillMaxWidth().height(50.dp), enabled = s.canSubmit) {
                Text(if (s.busy) "잠시만요…" else if (s.signUp) "가입하기" else "로그인")
            }
            TextButton(vm::toggleMode) { Text(if (s.signUp) "이미 계정이 있어요" else "계정 만들기") }

            if (server != null) {
                var url by remember { mutableStateOf(server.get()) }
                OutlinedTextField(
                    url, { url = it; server.set(it) }, Modifier.fillMaxWidth().padding(top = 24.dp),
                    label = { Text("서버 주소 (개발용)") }, singleLine = true,
                    supportingText = { Text("예: 192.168.0.5:3000") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                )
            }
        }
    }
}
