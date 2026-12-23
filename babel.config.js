module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // drizzle-kit이 만든 마이그레이션(.sql)을 앱 번들에 문자열로 넣기 위해 필요하다.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
