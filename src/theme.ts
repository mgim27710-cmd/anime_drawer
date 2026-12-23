/** 밝은 테마 하나만 쓴다(사용자 결정). 포인트 색은 한 가지만 둔다. */
export const colors = {
  background: '#FFFFFF',
  surface: '#F4F4F6',
  border: '#E3E3E8',
  text: '#16161A',
  textSecondary: '#6B6B76',
  accent: '#FF6B4A',
  accentText: '#FFFFFF',
  star: '#FFB400',
  starEmpty: '#D9D9DE',
  danger: '#D93B3B',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 6, md: 10, lg: 14 } as const;
