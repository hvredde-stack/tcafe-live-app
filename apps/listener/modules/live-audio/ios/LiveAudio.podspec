Pod::Spec.new do |s|
  s.name = 'LiveAudio'
  s.version = '1.0.0'
  s.summary = 'The live stream player of TCafe Live'
  s.license = 'UNLICENSED'
  s.author = 'TCafe Live'
  s.homepage = 'https://www.tcafelive.com'
  s.platforms = { :ios => '15.1' }
  s.swift_version = '5.9'
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.frameworks = 'AVKit', 'CarPlay', 'CoreLocation', 'MediaPlayer', 'WidgetKit'
  # Not there before iOS 26, 16.1 and 16: see WakeUp.swift.
  s.weak_frameworks = 'AlarmKit', 'ActivityKit', 'AppIntents'
  s.source_files = '*.swift'
  s.resource_bundles = { 'LiveAudioAssets' => ['assets/*.png'] }
end
